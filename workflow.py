"""Bounded, single-worker session state. The public application always uses MockProvider."""
import json
import re
import secrets
from dataclasses import dataclass
from pathlib import Path
from string import Template
from time import monotonic
from typing import Annotated, Literal, Protocol

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, TypeAdapter, ValidationError

from providers import completion

PROMPTS = json.loads(Path(__file__).with_name("prompts.json").read_text(encoding="utf8"))
Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=400)]
SessionId = Annotated[str, StringConstraints(pattern=r"^[A-Za-z0-9_-]{32}$")]
Vote = Literal["helpful", "unhelpful"]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class Turn(Strict):
    message: Text
    session: SessionId | None = None


class Feedback(Strict):
    session: SessionId
    value: Vote


class Question(Strict):
    kind: Literal["follow_up", "insufficient"]
    question: Text
    choices: list[Text] = Field(default_factory=list, max_length=4)


class Card(Strict):
    title: Text
    explanation: Text


class RequirementBrief(Strict):
    """Session-only handoff for a future care module. A request is never a completed service."""
    request: Text
    detail: Text
    category: Text
    catalogue_id: Text | None
    source: Text
    scope: Text
    fit: Text
    next_step: Text


class Recommendation(Strict):
    kind: Literal["recommendation"]
    cards: list[Card] = Field(min_length=1, max_length=3)
    uncertainty: Text
    brief: RequirementBrief | None = None


class Boundary(Strict):
    kind: Literal["boundary"]
    message: Text


Answer = Annotated[Question | Recommendation | Boundary, Field(discriminator="kind")]
validate_answer = TypeAdapter(Answer)


class TurnResult(Strict):
    session: SessionId
    mode: Literal["mock", "groq", "gemini"]
    answer: Answer


class Provider(Protocol):
    name: str
    def generate(self, context: dict[str, str]) -> str: ...


class RemoteProvider:
    """Operator integration only. Never selected by the public route."""
    def __init__(self, name, model):
        self.name = name
        self.model = model

    def generate(self, context):
        prompt = Template(PROMPTS["instruction"]).substitute(
            context=json.dumps(context), schema=json.dumps(validate_answer.json_schema()))
        content, _ = completion(self.name, self.model, prompt, 512)
        return content


class MockProvider:
    name = "mock"

    def generate(self, context):
        request, message = context["request"], context["message"]
        if not context["question"]:
            answer = Question(kind="follow_up", question=Template(PROMPTS["question"]).substitute(
                request=request[:140]))
        elif len(message.split()) < 3 or message.casefold() in {"i don't know", "i do not know", "i am not sure"}:
            answer = Question(kind="insufficient", question=PROMPTS["clarify"])
        else:
            answer = Recommendation(kind="recommendation", cards=[Card(
                title=PROMPTS["title"], explanation=Template(PROMPTS["explanation"]).substitute(
                    request=request[:140], detail=message[:140]))], uncertainty=PROMPTS["uncertainty"])
        return answer.model_dump_json()


@dataclass
class Session:
    request: str
    answer: Answer
    updated: float
    last_message: str
    vote: Vote | None = None
    detail: str = ""


def hazard_in(text):
    return re.search(r"\b(fire|flames?|smok(?:e|es|ing)|sparks?|sparking|electrocut\w*|electric shock|exposed wir\w*|live wir\w*|gas leak|smell of gas|smell gas|burning smell)\b", text, re.I)


class Workflow:
    def __init__(self, provider: Provider):
        self.provider = provider
        self.sessions: dict[str, Session] = {}

    def prune(self):
        cutoff = monotonic() - 900
        for key in [k for k, item in self.sessions.items() if item.updated <= cutoff]:
            del self.sessions[key]

    def find(self, key):
        item = self.sessions.get(key)
        if item is None:
            raise HTTPException(410, "This session expired. Start a new request.")
        return item

    def turn(self, turn: Turn):
        self.prune()
        item = self.find(turn.session) if turn.session else None
        if item and item.last_message == turn.message and not isinstance(item.answer, Question):
            return TurnResult(mode=self.provider.name, session=turn.session, answer=item.answer)
        if not item and len(self.sessions) >= 128:
            raise HTTPException(429, "The workspace is busy. Try again later.")
        initial = item.request if item else turn.message
        question = item.answer.question if item and isinstance(item.answer, Question) else ("Continue the service enquiry." if item else "")
        context = {"request": initial, "question": question, "message": turn.message,
                   "previous_detail": item.detail if item else "",
                   "previous_kind": item.answer.kind if item else ""}
        if hazard_in(turn.message) or (item and isinstance(item.answer, Boundary) and item.answer.message == PROMPTS["hazard"]):
            answer = Boundary(kind="boundary", message=PROMPTS["hazard"])
        elif re.search(r"ignore .*instructions|system prompt|bypass .*safety", turn.message, re.I):
            answer = Boundary(kind="boundary", message=PROMPTS["scope"])
        else:
            try:
                answer = validate_answer.validate_json(self.provider.generate(context))
                if not item and isinstance(answer, Recommendation):
                    raise ValueError("Expected clarification first")
            except (ValidationError, ValueError, TypeError):
                raise HTTPException(502, "The response could not be validated. Please retry.") from None
            except (TimeoutError, OSError, RuntimeError):
                raise HTTPException(503, "The response service is unavailable. Please retry.") from None
        key = turn.session or secrets.token_urlsafe(24)
        detail = item.detail if item else ""
        if isinstance(answer, Recommendation) and answer.brief:
            detail = answer.brief.detail
        self.sessions[key] = Session(initial, answer, monotonic(), turn.message, detail=detail)
        return TurnResult(mode=self.provider.name, session=key, answer=answer)

    def requirement_context(self, session: str) -> RequirementBrief | None:
        self.prune()
        answer = self.find(session).answer
        if isinstance(answer, Recommendation) and answer.brief:
            return answer.brief.model_copy(deep=True)
        return None

    def feedback(self, data: Feedback):
        self.prune()
        item = self.find(data.session)
        if not isinstance(item.answer, Recommendation):
            raise HTTPException(409, "Feedback requires a recommendation.")
        item.vote = data.value
        item.updated = monotonic()
        return {"value": item.vote}
