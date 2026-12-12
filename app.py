import os
from collections import deque
from pathlib import Path
from time import monotonic
from typing import Literal

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import ValidationError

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


app.mount("/", StaticFiles(directory=Path(__file__).parent / "frontend", html=True))
