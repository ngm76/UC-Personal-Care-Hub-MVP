import asyncio
import os
import unittest
from datetime import date, timedelta
from unittest.mock import patch

from fastapi import HTTPException
from pydantic import ValidationError

import continuity as hub


class ContinuityTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        hub.live_requests.clear()
        self.addCleanup(hub.live_requests.clear)
        self.key = self.enterContext(patch.dict(os.environ, {"GROQ_API_KEY": "test-only"}))
        today = date.today()
        self.visit = hub.Visit(id="00000000-0000-4000-8000-000000000044", category="washer",
            source="demo", date=str(today-timedelta(days=7)), expires=str(today+timedelta(days=7)),
            covered="bearing", guidance="monitor")

    def request(self, signals, **kw):
        return hub.RequestData(**({"category":"washer","signals":signals,"visits":[self.visit]} | kw))

    async def test_options_and_no_need(self):
        for signal, expected in [("installation","Possible service option"),("resolved","No immediate service")]:
            result=await hub.advise(self.request([signal]),False)
            self.assertEqual(result.outcome,expected)
            self.assertEqual(result.evidence,[])

    async def test_explicit_purifier_installation_live_scope(self):
        with patch("continuity.completion", return_value=('{"tool":"get_service_options","appliance":"purifier"}', {})) as provider:
            result = await hub.advise(self.request(["installation"], category="purifier"), True)
            self.assertEqual(result.outcome, "Possible service option")
            self.assertEqual(result.evidence, [])
            self.assertEqual(provider.call_args.kwargs["schema"]["properties"]["tool"]["enum"], ["get_service_options"])
        with patch("continuity.completion", return_value=('{"tool":"clarify","appliance":"purifier"}', {})):
            with self.assertRaises(HTTPException) as err:
                await hub.advise(self.request(["installation"], category="purifier"), True)
            self.assertEqual(err.exception.status_code, 502)

    async def test_recurrence_asks_for_component_then_checks(self):
        result=await hub.advise(self.request(["recurrence"]),False)
        self.assertEqual(result.outcome,"Clarification needed")
        self.assertIn("Bearing",result.choices)
        result=await hub.advise(self.request(["recurrence"],component="bearing"),False)
        self.assertEqual(result.outcome,"Possible coverage")
        self.assertEqual(result.evidence,[self.visit.id])
        result=await hub.advise(self.request(["recurrence","unknown_part"]),False)
        self.assertEqual(result.outcome,"Coverage unknown")

    async def test_expired_unknown_and_unrelated(self):
        for edits,expected in [
            ({"expires":str(date.today()-timedelta(days=1))},"Documented period ended"),
            ({"expires":""},"Coverage unknown"),
            ({"covered":"pump"},"Coverage unknown"),
            ({"category":"purifier"},"Coverage unknown"),
        ]:
            r=await hub.advise(self.request(["coverage"],component="bearing",visits=[self.visit.model_copy(update=edits)]),False)
            self.assertEqual(r.outcome,expected)
            if "category" in edits:self.assertEqual(r.evidence,[])

    async def test_external_history_and_request_isolation(self):
        previous=self.visit.model_copy(update={"source":"external"})
        a,b=await asyncio.gather(hub.advise(self.request(["history"],visits=[previous]),False),
                                 hub.advise(self.request(["history"],visits=[]),False))
        self.assertEqual(a.evidence,[previous.id])
        self.assertEqual(b.evidence,[])

    async def test_clarification_abstention_safety_and_maintenance(self):
        cases=[("unknown","unclear","Clarification needed"),("other","installation","Outside this catalogue"),
               ("washer","hazard","Safety first"),("purifier","maintenance","Care guidance")]
        for category,signal,outcome in cases:
            with patch("continuity.completion") as provider:
                r=await hub.advise(self.request([signal],category=category),signal=="hazard")
                self.assertEqual(r.outcome,outcome)
                provider.assert_not_called()

    async def test_provider_receives_only_bounded_signals(self):
        with patch("continuity.completion",return_value=('{"tool":"get_service_history","appliance":"washer"}',{"usage":{"total_tokens":42}})) as call:
            r=await hub.advise(self.request(["history"]),True)
            self.assertEqual((r.mode,r.tokens),("groq",42))
            self.assertNotIn(self.visit.id,call.call_args.args[2])
            self.assertNotIn(self.visit.date,call.call_args.args[2])
            properties=call.call_args.kwargs["schema"]["properties"]
            self.assertEqual(properties["tool"]["enum"], ["get_service_history"])
            self.assertEqual(properties["appliance"]["enum"], ["washer"])
        with self.assertRaises(ValidationError):
            self.request(["unrestricted raw input"])
        with self.assertRaises(ValidationError):
            self.request(["noise"], private_notes="canary")

    async def test_non_appliance_recovery_and_preference_privacy(self):
        visit=self.visit.model_copy(update={"category":"carpenter","covered":"unknown"})
        other=self.visit.model_copy(update={"category":"plumber"})
        d=self.request(["coverage"],category="carpenter",visits=[visit,other],preference="fragrance-free")
        with patch("continuity.completion",return_value=('{"tool":"check_warranty_conditions","appliance":"carpenter"}',{})) as call:
            result=await hub.advise(d,True)
            self.assertEqual(result.outcome,"Coverage unknown")
            self.assertEqual(result.evidence,[visit.id])
            prompt=call.call_args.args[2]
            self.assertNotIn("fragrance-free",prompt)
            self.assertNotIn(visit.id,prompt)
            self.assertNotIn(visit.expires,prompt)

    async def test_invalid_tool_scope_and_malformed_replies(self):
        for raw in ['{}','{"tool":"get_service_history","appliance":"purifier"}',
                    '{"tool":"get_service_options","appliance":"washer"}','{"tool":"invent","appliance":"washer"}']:
            with patch("continuity.completion",return_value=(raw,{})), self.assertRaises(HTTPException) as err:
                await hub.advise(self.request(["coverage"]),True)
            self.assertEqual(err.exception.status_code,502)

    async def test_timeout_and_budget_fail_closed(self):
        with patch("continuity.completion",side_effect=TimeoutError()),self.assertRaises(HTTPException) as err:
            await hub.advise(self.request(["history"]),True)
        self.assertEqual(err.exception.status_code,503)
        hub.live_requests.extend([hub.monotonic()]*6)
        with patch("continuity.completion") as provider,self.assertRaises(HTTPException) as err:
            await hub.advise(self.request(["history"]),True)
        self.assertEqual(err.exception.status_code,429)
        provider.assert_not_called()

    async def test_scope_followup_no_booking_or_provider_invention(self):
        for category, signals in [("electrician", ["scope_question","fan_context","installation"]), ("other", ["scope_question","cleaning_task","fan_context"])]:
            d = self.request(signals, category=category, visits=[])
            offline = await hub.advise(d, False)
            self.assertEqual(offline.tool, "abstain")
            self.assertEqual(offline.outcome, "Scope needs confirmation")
            self.assertIn("price", offline.message)
            self.assertEqual(offline.evidence, [])
            with patch("continuity.completion", return_value=(hub.json.dumps({"tool":"abstain","appliance":category}), {})) as call:
                live = await hub.advise(d, True)
                self.assertEqual((live.mode, live.message), ("groq",offline.message))
                self.assertEqual(call.call_args.kwargs["schema"]["properties"]["tool"]["enum"], ["abstain"])
