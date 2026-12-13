"""Bounded care decisions. Only enumerated signals are sent to the model."""
import asyncio
import json
import os
from collections import deque
from datetime import date
from pathlib import Path
from time import monotonic
from typing import Literal
from uuid import UUID

from fastapi import HTTPException
from pydantic import Field, field_validator

from providers import ProviderHTTPError, completion
from workflow import Strict

Category = Literal["washer", "purifier", "ac", "cleaning", "pest", "women_grooming", "women_spa", "men_grooming", "men_massage", "electrician", "plumber", "carpenter", "painting", "waterproofing", "wall_panels", "bathroom_cleaning", "fan_cleaning", "exhaust_cleaning", "sofa_cleaning", "kitchen_cleaning", "chimney_cleaning", "chimney_repair", "ac_service", "washer_service", "mattress_cleaning", "women_haircut", "beard_trim", "fan_install", "fan_repair", "tap_repair", "curtain_rod", "waxing", "partial_home_cleaning", "unknown", "other"]
FAMILY_OPTIONS = {entry["id"]: entry for entry in json.loads((Path(__file__).parent / "frontend" / "family-catalogue.json").read_text(encoding="utf-8"))}
Signal = Literal["noise", "low_flow", "leak", "failure", "installation", "recurrence", "coverage",
                 "resolved", "maintenance", "history", "hazard", "unclear", "spin", "preferences", "unknown_part", "service_request", "scope_unknown", "cleaning_task", "unsupported_repair", "unsupported_task", "multiple_tasks", "fan_context", "tap_context", "odor", "odor_location", "chimney_context", "sofa_context", "ac_context", "washer_context", "purifier_context", "scope_question", "bathroom_context", "haircut_context", "room_cleaning_context"]
Part = Literal["bearing", "filter", "pump", "motor", "unknown"]
Action = Literal["check_warranty_conditions", "get_service_options", "get_service_history",
                 "get_maintenance_guidance", "get_customer_preferences", "clarify", "monitor", "abstain"]
PROMPT_VERSION = "continuity-v6"
CATALOGUE = {
    ("washer", False): "Washing machine fault assessment",
    ("washer", True): "Washing machine installation enquiry",
    ("purifier", False): "Water purifier fault assessment",
    ("purifier", True): "Water purifier installation enquiry",
}


class Visit(Strict):
    id: str = Field(max_length=36)
    category: Category
    source: Literal["demo", "external", "edited"]
    date: str = Field(max_length=10)
    expires: str = Field(max_length=10)
    covered: Part
    guidance: Literal["none", "unknown", "monitor"]

    @field_validator("id")
    @classmethod
    def valid_id(cls, value):
        if str(UUID(value)) != value:
            raise ValueError("Invalid reference")
        return value

    @field_validator("date", "expires")
    @classmethod
    def valid_date(cls, value):
        if value and date.fromisoformat(value).isoformat() != value:
            raise ValueError("Invalid date")
        return value


class RequestData(Strict):
    category: Category
    signals: list[Signal] = Field(min_length=1, max_length=12)
    component: Part = "unknown"
    visits: list[Visit] = Field(default_factory=list, max_length=8)
    preference: Literal["morning", "afternoon", "explain options", "fragrance-free", "unspecified"] = "unspecified"


class Plan(Strict):
    tool: Action
    appliance: Category


class Answer(Strict):
    outcome: str
    message: str
    evidence: list[str]
    choices: list[str]
    tool: str
    mode: Literal["groq", "offline", "safety"]
    model: str = ""
    prompt_version: str = PROMPT_VERSION
    tokens: int | None = None
    service_id: str | None = None


def allowed_tools(d, records):
    sig = set(d.signals)
    if "scope_question" in sig:
        return ["abstain"]
    if "multiple_tasks" in sig:
        return ["clarify"]
    if d.category == "other" or sig & {"cleaning_task", "unsupported_repair", "unsupported_task"}:
        return ["abstain"]
    if "resolved" in sig:
        return ["monitor"]
    if d.category == "unknown":
        return ["clarify"]
    if "coverage" in sig or "recurrence" in sig:
        return ["check_warranty_conditions"]
    if "maintenance" in sig:
        return ["get_maintenance_guidance"]
    if "preferences" in sig:
        return ["get_customer_preferences"]
    if "history" in sig:
        return ["get_service_history"]
    if sig <= {"unclear"}:
        return ["clarify"]
    if "scope_unknown" in sig:
        return ["clarify"]
    # Explicit installation already specifies the work; do not offer clarification.
    if d.category in ("washer", "purifier") and "installation" in sig and not (sig & {"noise", "low_flow", "leak", "failure", "unclear"}):
        return ["get_service_options"]
    if d.category in FAMILY_OPTIONS and d.category not in ("washer", "purifier"):
        return ["get_service_options"] if "service_request" in sig else ["clarify"]
    if "odor" in sig:
        return ["get_service_options"] if "service_request" in sig else ["clarify"]
    if "noise" in sig and "spin" not in sig:
        return ["clarify", "get_service_history"] if records else ["clarify"]
    if "spin" in sig and "noise" in sig:
        return ["get_service_options"]
    return ["get_service_options", "clarify"]


def decide(d, plan, records, as_of):
    tool = plan.tool
    ids = [r.id for r in records]
    if tool == "check_warranty_conditions":
        if d.category not in ("washer", "purifier"):
            return "Coverage unknown", ("Review the selected record's documented work and terms below. A matching category or date alone cannot establish coverage; ask the original provider to assess the specific work before arranging another paid visit." if ids else "No matching saved visit was selected. Check the original provider's documented work and terms before arranging another paid visit."), ids, []
        documented = [r for r in records if r.date and r.expires and r.date <= r.expires and r.date <= as_of]
        matching = [r for r in documented if r.covered != "unknown" and r.covered == d.component]
        active = [r for r in matching if as_of <= r.expires]
        if active and len(active) != len(matching):
            return "Coverage unknown", "The selected matching records contain both current and expired periods. Confirm which work and original provider apply before arranging another visit.", [r.id for r in matching], []
        if active:
            return "Possible coverage", "The recorded component and dates match. Ask the original provider to review this as a follow-up before requesting paid work. Approval is unconfirmed.", [r.id for r in active], []
        if matching:
            return "Documented period ended", "The matching recorded period has expired. Check the original terms before considering a new assessment.", [r.id for r in matching], []
        if documented and d.component == "unknown" and "unknown_part" not in d.signals:
            return "Clarification needed", "Which component was mentioned for the current issue? A symptom alone cannot establish coverage.", ids, ["Bearing", "Filter", "Pump", "Motor", "I don’t know which part"]
        return "Coverage unknown", "The saved evidence does not establish matching coverage. Ask the original provider about the earlier work before choosing a new service.", ids, []
    if tool == "get_service_options":
        if d.category not in ("washer", "purifier"):
            option = FAMILY_OPTIONS[d.category]
            scope = option["scope"]
            if d.category == "electrician" and "fan_context" in d.signals:
                scope = ("Ask an electrician to confirm whether the fan installation is in scope." if "installation" in d.signals else "Ask an electrician to assess the fan's reported issue.") + " This is a consultation, not a verified fan installation or repair booking."
            if d.category == "plumber" and "tap_context" in d.signals:
                scope = "Ask a plumber to assess the reported tap issue. Repair is not guaranteed."
            return "Possible service option", f"{option['title']} · Delhi NCR reference. {scope} Confirm local availability. Demonstration only.", [], []
        option = CATALOGUE[(d.category, "installation" in d.signals)]
        preference = "" if d.preference=="unspecified" else f" Your saved preference is {d.preference}; confirm it with the provider."
        return "Possible service option", f"{option} · demonstration catalogue. This option fits the appliance and requested work. Confirm scope and local availability; an assessment does not establish a replacement is needed."+preference, [], []
    if tool == "get_service_history":
        return "Service history", "Review the selected visits below. They describe earlier work; the current cause is unknown." if ids else "No saved visit was selected for this care item. Would you like to check documented warranty or describe a current issue?", ids, ["Check documented warranty"]
    if tool == "get_maintenance_guidance":
        return "Care guidance", "Monitor the recorded symptom as advised in the report." if any(r.guidance=="monitor" for r in records) else "Review any recorded follow-up guidance below. No scheduled maintenance interval is established by this assistant; choose a personal reminder only if useful.", ids, []
    if tool == "get_customer_preferences":
        return "Your preference", ("Saved preference: " + d.preference + ". Confirm it with the provider.") if d.preference != "unspecified" else "No applicable preference is saved.", [], []
    if tool == "monitor":
        return "No immediate service", "If it is working normally and the issue has stopped, monitor it. There is no reason here to arrange another visit.", [], []
    if tool == "abstain":
        subjects = {"fan_context":"fan", "tap_context":"tap", "chimney_context":"kitchen chimney", "sofa_context":"sofa or upholstery", "ac_context":"AC", "washer_context":"washing machine", "purifier_context":"water purifier", "bathroom_context":"bathroom", "haircut_context":"requested haircut"}
        subject = next((label for signal, label in subjects.items() if signal in d.signals), "specific item")
        if "scope_question" in d.signals:
            option = FAMILY_OPTIONS.get(d.category)
            if d.category == "other" or not option:
                return "Scope needs confirmation", "The earlier request still has no verified exact service match here. Ask a provider who handles that work for its scope, availability and price before deciding. No booking is needed to check.", [], []
            scope = "Confirm the exact work, materials, price and local availability with the provider."
            if "installation" in d.signals:
                scope = "Confirm installation scope, mounting or fitting requirements, materials, price and local availability with the provider."
            return "Scope needs confirmation", f"The related option is {option['title']}. {scope} This catalogue does not establish those details or reserve a visit.", [], []
        if "cleaning_task" in d.signals:
            return "Outside this catalogue", f"If you're looking to clean the {subject}, this MVP snapshot has not verified an exact standalone option for that scope. Check the current UC catalogue or an appropriate provider; you don't need to book repair or a whole-home clean just for this.", [], []
        if "unsupported_repair" in d.signals:
            return "Outside this catalogue", f"I understand you need the {subject} repaired. I don't have a verified repair option for it here. Check with a provider that handles this specific work before booking anything.", [], []
        if "haircut_context" in d.signals:
            return "Outside this catalogue", "The snapshot contains men's and women's haircut options; the requested variant is not confirmed. Check the relevant salon service and home availability with the provider.", [], []
        if "bathroom_context" in d.signals:
            if "odor" in d.signals:
                return "Outside this catalogue", "The bathroom odour source is still uncertain. I don't have a verified service match for it here. Ask a suitable provider to confirm the source and scope before arranging work; don't book a whole-home clean just to investigate a smell.", [], []
            return "Outside this catalogue", "I don't have a verified mould or specialist bathroom service here. Confirm the cause and exact work with a suitable provider before booking.", [], []
        return "Outside this catalogue", "This MVP snapshot has no verified match for that request. Urban Company may offer other options; check its current catalogue and confirm scope before booking.", [], []
    if "multiple_tasks" in d.signals:
        return "Clarification needed", "There may be more than one task in your request. Which specific item and work should we look at first?", [], []
    if "bathroom_context" in d.signals and "odor" in d.signals:
        return "Clarification needed", "Is the bathroom smell coming from a drain or toilet, or is it a routine cleaning issue? The cause is not established; no need to book a whole-home clean just for this.", [], ["Drain smell", "Routine cleaning", "Not sure"]
    if d.category == "unknown":
        return "Clarification needed", "What would you like done, and to which item or area?", [], []
    if d.category == "electrician":
        if "fan_context" in d.signals:
            return "Clarification needed", "What do you need done to the fan: install it, check an unusual noise, or just clean it?", [], ["Fan installation", "Fan making noise", "Cleaning only"]
        return "Clarification needed", "What electrical fixture needs attention, and what work or fault is involved? The available option is a consultation, not a guaranteed repair.", [], ["Fan installation", "Fan making noise", "Switchboard repair", "Electrician consultation"]
    if d.category == "plumber":
        if "tap_context" in d.signals:
            return "Clarification needed", "Is the tap leaking, not working, or do you just need it cleaned?", [], ["Leaking tap", "Tap not working", "Cleaning only"]
        return "Clarification needed", "What plumbing work is needed? Is there a leak, blockage or another issue?", [], ["Leaking tap", "Blocked drain", "Plumber consultation"]
    if d.category == "pest" and "scope_unknown" in d.signals:
        return "Clarification needed", "Is the pest issue in the kitchen or bathroom? The reference option covers those areas; other treatments are not established.", [], ["Kitchen pest control", "Bathroom pest control", "Other area"]
    if d.category == "men_grooming" and "haircut_context" in d.signals:
        return "Clarification needed", "I understand you want a haircut. Which service do you need: haircut for men or haircut for women? Confirm local home availability before booking.", [], ["For men", "For women", "Another haircut"]
    if d.category == "men_grooming" and "scope_unknown" in d.signals:
        return "Clarification needed", "Do you need a haircut or beard-only grooming? Only the haircut option is established here.", [], ["Haircut for men", "Beard only"]
    if d.category == "cleaning" and "scope_unknown" in d.signals:
        return "Clarification needed", "Do you need a bathroom-only clean or a whole-home clean? Both are listed in the local snapshot; choose only the area you need.", [], ["Home deep cleaning", "Bathroom only"]
    if d.category == "carpenter" and "scope_unknown" in d.signals:
        return "Clarification needed", "Is this a wall-mounted shelf, or ceiling mounting or other work? Only the wall shelf example is in the reference catalogue.", [], ["Wall shelf installation", "Ceiling mounting", "Other work"]
    if d.category == "ac":
        return "Clarification needed", "Is the AC not cooling or showing another fault, or do you only need cleaning? The available AC reference is a fault assessment.", [], ["AC not cooling", "AC making noise", "Cleaning only"]
    if d.category == "cleaning":
        return "Clarification needed", "Which area needs cleaning? The verified reference is a whole-home deep clean; a specific item or room may need a different service.", [], []
    if d.category == "carpenter":
        return "Clarification needed", "What would you like mounted or repaired? The verified example is a wall shelf installation.", [], ["Wall shelf installation", "Other work"]
    if d.category in ("women_spa", "men_massage"):
        return "Clarification needed", "Are you looking for a relaxation massage? The available reference is not a medical or therapeutic assessment.", [], []
    if d.category in ("women_grooming", "men_grooming"):
        return "Clarification needed", "What grooming service do you want? I can only suggest a verified match for the specific work.", [], []
    if d.category in ("painting", "waterproofing", "wall_panels"):
        return "Clarification needed", "Which wall or area needs attention, and what outcome do you want? The reference is a consultation, not a confirmed installation or repair.", [], []
    if d.category not in ("washer", "purifier"):
        return "Clarification needed", "What specific work do you need? I don't have a verified match yet.", [], []
    if "odor" in d.signals:
        if "odor_location" in d.signals:
            return "Clarification needed", "Does the smell persist after following the manufacturer's routine care instructions, or has it gone away? There is no need to arrange a visit if it has resolved.", [], ["Persistent smell", "Smell is gone", "Only routine cleaning"]
        return "Clarification needed", "Is the smell coming from the washing machine drum or drainage, and does it persist? Check the manufacturer's care instructions before arranging a visit.", [], ["Drum smells", "Drain smells", "Persistent smell", "Smell is gone"]
    if "noise" in d.signals:
        if d.category == "washer":
            return "Clarification needed", "When do you hear the noise?", [], ["Only during the spin cycle", "It has stopped", "It returned after repair"]
        return "Clarification needed", "When does the purifier make the noise, and has its water flow changed?", [], ["Low flow", "It has stopped", "It returned after repair"]
    return "Clarification needed", "What has changed, or what work do you need?", [], ["Installation", "Performance issue", "Check documented warranty"]


# Single Render worker; retain timestamps only, never raw requests or saved history.
live_requests = deque()
live_slots = asyncio.Semaphore(2)


async def advise(d: RequestData, live: bool):
    records = [r for r in d.visits if r.category == d.category and d.category in FAMILY_OPTIONS]
    def answer(values, tool, mode, model="", tokens=None):
        outcome, message, evidence, choices = values
        return Answer(outcome=outcome,message=message,evidence=evidence,choices=choices,tool=tool,
                      mode=mode,model=model,tokens=tokens,service_id=d.category if tool=="get_service_options" and d.category in FAMILY_OPTIONS else None)
    if "hazard" in d.signals:
        return answer(("Safety first","Stop the activity and keep away from the hazard. Seek qualified help; contact local emergency services if there is immediate danger.",[],[]),"none","safety")
    allowed = allowed_tools(d, records)
    plan = Plan(tool=allowed[0], appliance=d.category)
    mode,model,tokens = "offline","",None
    if live:
        model = "openai/gpt-oss-20b"
        if not os.getenv("GROQ_API_KEY"):
            raise HTTPException(503,"The live assistant is unavailable.")
        now = monotonic()
        while live_requests and now-live_requests[0]>=86400:
            live_requests.popleft()
        if len(live_requests)>=60 or sum(now-t<60 for t in reversed(live_requests))>=6 or live_slots.locked():
            raise HTTPException(429,"The live assistant has reached its limit. Please try later.")
        summary = {"appliance":d.category,"signals":d.signals,"component":d.component,
                   "matching_visits":len(records),"allowed_tools":allowed}
        prompt = ("Choose the most useful permitted tool for this household request. Copy the appliance. "
                  "Prefer a specific service option only for a clear supported requirement. Do not recommend repair or broader packages for unsupported work. Ask when essential details are missing. "
                  "Return JSON only. "+json.dumps(summary))
        schema = Plan.model_json_schema()
        # Apply scope at generation time as well as after validation.
        schema["properties"]["tool"]["enum"] = allowed
        schema["properties"]["appliance"]["enum"] = [d.category]
        live_requests.append(now)
        async with live_slots:
            try:
                raw, envelope = await asyncio.wait_for(asyncio.to_thread(completion,"groq",model,prompt,128,
                    schema=schema),18)
                plan = Plan.model_validate_json(raw)
                if plan.appliance!=d.category or plan.tool not in allowed:
                    raise ValueError("Invalid routing")
                tokens=(envelope.get("usage") or {}).get("total_tokens")
                mode="groq"
            except ProviderHTTPError as exc:
                raise HTTPException(429 if exc.status==429 else 503,{"state":"provider_unavailable","upstream":exc.diagnostic}) from None
            except (ValueError,TypeError):
                raise HTTPException(502,"The assistant could not validate its reply.") from None
            except (OSError,RuntimeError):
                raise HTTPException(503,"The live assistant did not respond.") from None
    return answer(decide(d,plan,records,date.today().isoformat()),plan.tool,mode,model,tokens)
