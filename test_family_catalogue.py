import unittest
from unittest.mock import patch
import continuity as hub

class FamilyCatalogueTests(unittest.IsolatedAsyncioTestCase):
    async def test_catalogue_and_direct_requests(self):
        self.assertEqual(len(hub.FAMILY_OPTIONS), 15)
        self.assertEqual(len({e["family"] for e in hub.FAMILY_OPTIONS.values()}), 6)
        for category, entry in hub.FAMILY_OPTIONS.items():
            with self.subTest(category=category):
                self.assertTrue(entry["url"].startswith("https://www.urbancompany.com/"))
                signals=["installation"] if category in ("washer","purifier") else ["service_request"]
                result=await hub.advise(hub.RequestData(category=category,signals=signals),False)
                self.assertEqual(result.tool,"get_service_options")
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
