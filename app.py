import asyncio
import hmac
import os
from collections import deque
from pathlib import Path
from time import monotonic
from typing import Literal

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import ValidationError

from continuity import Answer as CareAnswer, RequestData, advise
from semantic_advisor import SemanticRequest, SemanticAnswer, semantic_advise
from providers import ProviderHTTPError
from synthetic_tools import Evaluation, ToolResult, evaluate
from care import Guidance, History, Inquiry, MockCare, Note, Report, Summary, operate
from advisor import AdvisorMock
from contract import Probe, Reply
from workflow import Feedback, Turn, TurnResult, Workflow

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
origin = os.getenv("FRONTEND_ORIGIN")
if origin:
    app.add_middleware(CORSMiddleware, allow_origins=[origin], allow_methods=["POST"],
                       allow_headers=["Content-Type"])

# Single-worker global budget. Check and reserve before the first await.
requests_seen = deque()
workflow_requests = deque()
workflow = Workflow(AdvisorMock())


class MockReply(Reply):
    mode: Literal["mock"] = "mock"


@app.get("/api/health")
async def health():
    if os.getenv("HUB_LIVE_ENABLED") == "1":
        if not os.getenv("GROQ_API_KEY", "").strip():
            raise HTTPException(503, "Live care is enabled but its server credential is missing.")
        return {"status": "ready", "mode": "mock", "continuity": "groq"}
    return {"status": "ready", "mode": "mock"}


async def read_input(request, schema, body_limit, history, limit):
    now = monotonic()
    while history and history[0] <= now - 60:
        history.popleft()
    if len(history) >= limit:
        raise HTTPException(429, "Request limit reached. Try again in a minute.",
                            headers={"Retry-After": "60"})
    history.append(now)

    if request.headers.get("content-type", "").split(";")[0].strip().lower() != "application/json":
        raise HTTPException(415, "Send a JSON object.")
    body = bytearray()
    async for chunk in request.stream():
        if len(body) + len(chunk) > body_limit:
            raise HTTPException(413, "Request exceeds the size limit.")
        body.extend(chunk)
    try:
        return schema.model_validate_json(body)
    except ValidationError:
        raise HTTPException(422, "Invalid request fields.") from None


@app.post("/api/check", response_model=MockReply)
async def check(request: Request):
    await read_input(request, Probe, 256, requests_seen, 12)
    return MockReply(signal="pong")


@app.post("/api/turn", response_model=TurnResult)
async def turn(request: Request):
    data = await read_input(request, Turn, 4096, workflow_requests, 60)
    return workflow.turn(data)


@app.post("/api/feedback")
async def feedback(request: Request):
    data = await read_input(request, Feedback, 256, workflow_requests, 60)
    return workflow.feedback(data)


care_provider = MockCare()


@app.post("/api/care/report", response_model=Report)
async def report(request: Request):
    data = await read_input(request, Note, 8192, workflow_requests, 60)
    return operate(care_provider, "report", data, Report)


@app.post("/api/care/summary", response_model=Summary)
async def summary(request: Request):
    data = await read_input(request, History, 131072, workflow_requests, 60)
    return operate(care_provider, "summary", data, Summary)


@app.post("/api/care/assistant", response_model=Guidance)
async def assistance(request: Request):
    data = await read_input(request, Inquiry, 131072, workflow_requests, 60)
    return operate(care_provider, "assistant", data, Guidance)


# A live reservation survives failures and timeouts for the life of this single worker.
evaluation_requests = deque()
app.state.live_reserved = False


def evaluation_error(code, reason):
    return HTTPException(code, detail={"state": reason, "fallback": "mock_available"})


@app.post("/api/evaluate", response_model=ToolResult)
async def evaluate_fixture(request: Request):
    data = await read_input(request, Evaluation, 256, evaluation_requests, 12)
    if data.mode == "mock":
        return evaluate(data)

    if os.getenv("MVP_LIVE_ENABLED") != "1":
        raise evaluation_error(403, "live_disabled")
    token = os.getenv("MVP_OPERATOR_TOKEN", "")
    supplied = request.headers.get("Authorization", "")
    if len(token) < 32 or not hmac.compare_digest(supplied.encode(), ("Bearer " + token).encode()):
        raise evaluation_error(403, "operator_access_required")
    model = os.getenv("GROQ_MODEL", "").strip()
    if not model or not os.getenv("GROQ_API_KEY", "").strip():
        raise evaluation_error(503, "provider_unconfigured")
    if app.state.live_reserved:
        raise evaluation_error(429, "live_budget_used")
    app.state.live_reserved = True
    try:
        return await asyncio.wait_for(asyncio.to_thread(evaluate, data, model), timeout=18)
    except TimeoutError:
        raise evaluation_error(504, "provider_timeout") from None
    except ProviderHTTPError as exc:
        status, reason = (429, "provider_rate_limited") if exc.status == 429 else (503, "provider_unavailable")
        error = evaluation_error(status, reason)
        error.detail["upstream"] = exc.diagnostic
        raise error from None
    except (OSError, RuntimeError):
        raise evaluation_error(503, "provider_unavailable") from None
    except (ValueError, TypeError):
        raise evaluation_error(502, "invalid_provider_response") from None


continuity_requests = deque()


@app.post("/api/continuity", response_model=CareAnswer)
async def continuity(request: Request):
    data = await read_input(request, RequestData, 8192, continuity_requests, 50)
    return await advise(data, False)


@app.post("/api/semantic", response_model=SemanticAnswer)
async def semantic(request: Request):
    if os.getenv("HUB_LIVE_ENABLED") != "1":
        raise HTTPException(403, "Live semantic guidance is disabled.")
    data = await read_input(request, SemanticRequest, 8192, continuity_requests, 50)
    evidence = os.getenv("HUB_SEMANTIC_EVIDENCE") == "1" and request.client is not None and request.client.host in {"127.0.0.1", "::1"}
    return await semantic_advise(data, evidence=evidence)


app.mount("/", StaticFiles(directory=Path(__file__).parent / "frontend", html=True))
