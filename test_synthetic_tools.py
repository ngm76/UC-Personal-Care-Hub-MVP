import asyncio
import json
import unittest
from unittest.mock import patch

from fastapi import HTTPException
from starlette.requests import Request

import app as server
from providers import ProviderHTTPError


class ToolExecutionTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        server.evaluation_requests.clear()
        server.app.state.live_reserved = False
        self.addCleanup(setattr, server.app.state, "live_reserved", False)
        self.addCleanup(server.evaluation_requests.clear)
        self.token = "synthetic-test-only-" * 2
        self.enterContext(patch.dict("os.environ", {
            "MVP_LIVE_ENABLED": "1", "MVP_OPERATOR_TOKEN": self.token,
            "GROQ_API_KEY": "fixture", "GROQ_MODEL": "fixture-model",
        }))
        self.connection = self.enterContext(patch("providers.http.client.HTTPSConnection"))
        self.http = self.connection.return_value
        self.response = self.http.getresponse.return_value
        self.response.status = 200

    async def post(self, fixture="count-example", mode="groq", token=None, **extra):
        payload = json.dumps(dict(fixture=fixture, mode=mode, **extra)).encode()
        headers = [(b"content-type", b"application/json"),
                   (b"authorization", ("Bearer " + (self.token if token is None else token)).encode())]

        async def receive():
            return {"type": "http.request", "body": payload, "more_body": False}

        return await server.evaluate_fixture(Request({"type": "http", "headers": headers}, receive))

    def reply(self, content):
        self.response.read.return_value = json.dumps({"choices": [{"message": {"content": content}}]}).encode()

    async def expect_state(self, status, state, **args):
        with self.assertRaises(HTTPException) as error:
            await self.post(**args)
        self.assertEqual(error.exception.status_code, status)
        self.assertEqual(error.exception.detail["state"], state)
        self.assertEqual(error.exception.detail["fallback"], "mock_available")

    async def test_transport_selection_and_one_attempt_under_concurrency(self):
        self.reply('{"tool":"uppercase","text":"silver leaf"}')
        results = await asyncio.gather(self.post("uppercase-example"), self.post("uppercase-example"),
                                       return_exceptions=True)
        self.assertEqual(results[0].model_dump(), {"mode":"groq","tool":"uppercase","result":"SILVER LEAF"})
        self.assertEqual(results[1].detail["state"], "live_budget_used")
        self.http.request.assert_called_once()
        body = json.loads(self.http.request.call_args.kwargs["body"])
        self.assertEqual(body["model"], "fixture-model")
        self.assertEqual(body["max_completion_tokens"], 128)
        self.assertEqual(body["response_format"], {"type": "json_object"})

    async def test_opt_in_credentials_and_fixture_validation_precede_transport(self):
        with patch.dict("os.environ", {"MVP_LIVE_ENABLED":"0"}):
            await self.expect_state(403, "live_disabled")
        await self.expect_state(403, "operator_access_required", token="wrong")
        with patch.dict("os.environ", {"GROQ_API_KEY":""}):
            await self.expect_state(503, "provider_unconfigured")
        with self.assertRaises(HTTPException) as error:
            await self.post(text="unexpected")
        self.assertEqual(error.exception.status_code, 422)
        self.connection.assert_not_called()
        self.assertFalse(server.app.state.live_reserved)

    async def test_malformed_or_wrong_plans_never_execute(self):
        for content in ["bad json", '{"tool":"other","text":"amber blue green"}',
                        '{"tool":"uppercase","text":"amber blue green"}',
                        '{"tool":"count_words","text":"changed"}',
                        '{"tool":"count_words","text":"amber blue green","extra":1}']:
            with self.subTest(content=content), patch.dict("synthetic_tools.TOOLS", {}, clear=True):
                server.app.state.live_reserved = False
                self.reply(content)
                await self.expect_state(502, "invalid_provider_response")

    async def test_provider_failures_spend_reservation_and_allow_explicit_mock(self):
        for failure, code, state in [(TimeoutError(),504,"provider_timeout"),
                                     (OSError(),503,"provider_unavailable"),
                                     (ProviderHTTPError(429),429,"provider_rate_limited")]:
            with self.subTest(state=state):
                server.app.state.live_reserved = False
                self.http.request.side_effect = failure
                before = self.http.request.call_count
                await self.expect_state(code, state)
                await self.expect_state(429, "live_budget_used")
                offline = await self.post(mode="mock")
                self.assertEqual((offline.mode, offline.result), ("mock",3))
                self.assertEqual(self.http.request.call_count, before + 1)

    async def test_verified_model_contract(self):
        with patch.dict("os.environ", {"GROQ_MODEL": "openai/gpt-oss-20b"}):
            self.reply('{"tool":"count_words","text":"amber blue green"}')
            self.assertEqual((await self.post()).result, 3)
        body = json.loads(self.http.request.call_args.kwargs["body"])
        fmt = body["response_format"]
        self.assertEqual(fmt["type"], "json_schema")
        self.assertTrue(fmt["json_schema"]["strict"])
        schema = fmt["json_schema"]["schema"]
        self.assertEqual(set(schema["required"]), {"tool", "text"})
        self.assertFalse(schema["additionalProperties"])
        self.assertEqual(body["reasoning_effort"], "low")

    async def test_only_allowlisted_error_details_escape(self):
        self.response.status = 400
        for body, expected in [
            (json.dumps({"error":{"code":"json_validate_failed","type":"invalid_request_error",
                                  "param":"SECRET-CANARY","message":"SECRET-CANARY",
                                  "failed_generation":"SECRET-CANARY"}}).encode(), "json_validate_failed"),
            (b"SECRET-CANARY", "unknown"),
            (b"{" * 4096, "unknown"),
        ]:
            server.app.state.live_reserved = False
            self.response.read.return_value = body
            with self.assertRaises(HTTPException) as err:
                await self.post()
            detail = err.exception.detail
            self.assertEqual(detail["upstream"]["code"], expected)
            self.assertEqual(detail["upstream"]["param"], "unknown")
            self.assertEqual(detail["upstream"]["status"], 400)
            self.assertNotIn("CANARY", json.dumps(detail))
            self.response.read.assert_called_with(4096)
