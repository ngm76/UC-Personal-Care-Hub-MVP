"""Solution-independent tool routing with a closed set of synthetic fixtures."""
import json
from typing import Literal

from pydantic import Field

from providers import completion
from workflow import Strict


class Evaluation(Strict):
    fixture: Literal["count-example", "uppercase-example"]
    mode: Literal["mock", "groq"] = "mock"


class ToolCall(Strict):
    tool: Literal["count_words", "uppercase"]
    text: str = Field(min_length=1, max_length=80)


class ToolResult(Strict):
    mode: Literal["mock", "groq"]
    tool: Literal["count_words", "uppercase"]
    result: int | str


FIXTURES = {
    "count-example": ("Count the words", "amber blue green", "count_words"),
    "uppercase-example": ("Convert to uppercase", "silver leaf", "uppercase"),
}


def count_words(text: str) -> int:
    return len(text.split())


TOOLS = {"count_words": count_words, "uppercase": str.upper}


def evaluate(request: Evaluation, model: str = "") -> ToolResult:
    instruction, text, expected_tool = FIXTURES[request.fixture]
    if request.mode == "mock":
        call = ToolCall(tool=expected_tool, text=text)
    else:
        prompt = (
            "Choose count_words or uppercase to perform the task. Return only JSON "
            'with keys "tool" and "text". Copy the input text exactly. Task: '
            + json.dumps({"instruction": instruction, "input": text})
        )
        options = {}
        if model == "openai/gpt-oss-20b":
            # Use the supported strict schema subset. Length and fixture equality
            # remain independently enforced by the local validator.
            schema = ToolCall.model_json_schema()
            schema["properties"]["text"] = {"type": "string"}
            options["schema"] = schema
        raw, _ = completion("groq", model, prompt, 128, **options)
        call = ToolCall.model_validate_json(raw)
    if call.tool != expected_tool or call.text != text:
        raise ValueError("Tool call does not match the synthetic task.")
    return ToolResult(mode=request.mode, tool=call.tool, result=TOOLS[call.tool](call.text))
