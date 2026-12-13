import unittest
from typing import get_args
from unittest.mock import patch
import continuity as hub

class FamilyCatalogueTests(unittest.IsolatedAsyncioTestCase):
    async def test_catalogue_and_direct_requests(self):
        self.assertEqual(len(hub.FAMILY_OPTIONS), 32)
        self.assertEqual(set(get_args(hub.Category)), set(hub.FAMILY_OPTIONS) | {"unknown", "other"})
        self.assertEqual(len({e["family"] for e in hub.FAMILY_OPTIONS.values()}), 6)
        for category, entry in hub.FAMILY_OPTIONS.items():
            with self.subTest(category=category):
                self.assertTrue(entry["url"].startswith("https://www.urbancompany.com/"))
                self.assertTrue(entry["supported_tasks"])
                self.assertTrue(entry["exclusions"])
                self.assertIn(entry["source_type"], ["listing_reference","category_reference"])
                signals=["installation"] if category in ("washer","purifier") else ["service_request"]
                result=await hub.advise(hub.RequestData(category=category,signals=signals),False)
                self.assertEqual(result.tool,"get_service_options")
                self.assertEqual(result.service_id,category)
                self.assertEqual(result.evidence,[])
    async def test_electrical_consultation_and_safety(self):
        for signals in (["installation","service_request"],["noise","service_request"]):
            result=await hub.advise(hub.RequestData(category="electrician",signals=signals),False)
            self.assertEqual(result.tool,"get_service_options")
            self.assertIn("Electrician consultation",result.message)
            self.assertEqual(result.evidence,[])
        result=await hub.advise(hub.RequestData(category="electrician",signals=["unclear"]),False)
        self.assertEqual(result.tool,"clarify")
        self.assertIn("Fan installation",result.choices)

    async def test_intent_scope_and_mock_live(self):
        cases=[
            ("other",["cleaning_task"],"abstain","specific item"),
            ("other",["cleaning_task","fan_context"],"abstain","clean the fan"),
            ("other",["unsupported_repair","sofa_context"],"abstain","sofa or upholstery repaired"),
            ("electrician",["cleaning_task","service_request"],"abstain","specific item"),
            ("other",["unsupported_repair"],"abstain","repaired"),
            ("electrician",["fan_context","unclear"],"clarify","just clean"),
            ("plumber",["tap_context"],"clarify","cleaned"),
            ("washer",["odor"],"clarify","drum or drainage"),
            ("washer",["odor","odor_location"],"clarify","Does the smell persist"),
            ("washer",["odor","service_request"],"get_service_options","Washing machine fault assessment"),
            ("unknown",["resolved"],"monitor","no reason"),
            ("unknown",["multiple_tasks"],"clarify","one task"),
            ("other",["cleaning_task","sofa_context"],"abstain","clean the sofa"),
            ("other",["cleaning_task","bathroom_context"],"abstain","clean the bathroom"),
            ("unknown",["bathroom_context","odor"],"clarify","drain or toilet"),
            ("men_grooming",["scope_unknown","haircut_context"],"clarify","haircut for men or haircut for women"),
            ("other",["unsupported_task","haircut_context"],"abstain","home availability"),
            ("purifier",["history"],"get_service_history","No saved visit was selected"),
            ("electrician",["failure","fan_context","service_request"],"get_service_options","Electrician consultation"),
        ]
        for category,signals,tool,fragment in cases:
            with self.subTest(category=category,signals=signals):
                d=hub.RequestData(category=category,signals=signals)
                offline=await hub.advise(d,False)
                self.assertEqual(offline.tool,tool)
                self.assertIn(fragment,offline.message)
                hub.live_requests.clear()
                with patch.dict("os.environ",{"GROQ_API_KEY":"test-only"}), patch("continuity.completion",return_value=(hub.json.dumps({"tool":tool,"appliance":category}),{})) as provider:
                    live=await hub.advise(d,True)
                    self.assertEqual((live.mode,live.tool,live.message),("groq",tool,offline.message))
                    self.assertEqual(provider.call_args.kwargs["schema"]["properties"]["tool"]["enum"],[tool])
                self.assertEqual(live.evidence,[])
        hub.live_requests.clear()

    async def test_scope_and_hazard(self):
        ambiguous=await hub.advise(hub.RequestData(category="carpenter",signals=["installation","scope_unknown"]),False)
        self.assertEqual(ambiguous.tool,"clarify")
        self.assertIn("Wall shelf installation",ambiguous.choices)
        result=await hub.advise(hub.RequestData(category="carpenter",signals=["scope_unknown"]),False)
        self.assertEqual(result.tool,"clarify")
        with patch("continuity.completion") as provider:
            result=await hub.advise(hub.RequestData(category="electrician",signals=["hazard"]),True)
            self.assertEqual(result.mode,"safety")
            provider.assert_not_called()

    async def test_expanded_catalogue_provider_grounding(self):
        for category in ("bathroom_cleaning","fan_cleaning","sofa_cleaning","kitchen_cleaning","chimney_cleaning","women_haircut"):
            with self.subTest(category=category):
                d=hub.RequestData(category=category,signals=["service_request"])
                offline=await hub.advise(d,False)
                self.assertEqual(offline.service_id,category)
                self.assertIn(hub.FAMILY_OPTIONS[category]["title"],offline.message)
                hub.live_requests.clear()
                with patch.dict("os.environ",{"GROQ_API_KEY":"test-only"}), patch("continuity.completion",return_value=(hub.json.dumps({"tool":"get_service_options","appliance":category}),{})) as provider:
                    live=await hub.advise(d,True)
                    self.assertEqual((live.service_id,live.message),(category,offline.message))
                    self.assertEqual(provider.call_args.kwargs["schema"]["properties"]["appliance"]["enum"],[category])
                self.assertEqual(live.evidence,[])
        hub.live_requests.clear()
