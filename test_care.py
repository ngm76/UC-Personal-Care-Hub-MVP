import json
import unittest
from unittest.mock import Mock, patch

from fastapi import HTTPException
from pydantic import ValidationError

from care import Guidance, History, Inquiry, MockCare, Note, RemoteCare, Report, Summary, operate

VISIT = dict(profile="Washer", date="2026-10-02", source="Simulated report", work="Inspected drum.",
             parts="No change.", warranty="Not documented.", notes="Quiet during test.")


class CareTests(unittest.TestCase):
    def test_unstated_warranty(self):
        report = operate(MockCare(), "report", Note(notes="Checked the oven. Replaced a hinge."), Report)
        self.assertEqual(report.warrantyStatus, "Not documented.")
        self.assertIn("hinge", report.partsRecorded)
        self.assertIn("oven", report.workPerformed)

    def test_empty_history(self):
        result = operate(MockCare(), "summary", History(profile="Fridge", records=[]), Summary)
        self.assertIn("No selected", result.summary)

    def test_cross_profile_rejected(self):
        with self.assertRaises(ValidationError):
            History(profile="Oven", records=[VISIT])

    def test_date_order(self):
        older = {**VISIT, "date":"2025-03-05", "source":"External customer record"}
        result = operate(MockCare(), "summary", History(profile="Washer",records=[older,VISIT]),Summary)
        self.assertTrue(result.summary.startswith("2026-10-02"))
        self.assertIn("External customer", result.summary)

    def test_hazard_skips_provider(self):
        provider = Mock()
        result = operate(provider, "assistant", Inquiry(profile="Washer",records=[VISIT],question="It is sparking."), Guidance)
        provider.generate.assert_not_called()
        self.assertIn("hazard", result.suggestedNextStep.lower())

    def test_selected_parts_in_context(self):
        row = {**VISIT, "parts":"Inlet seal replaced."}
        data = Inquiry(profile="Washer",records=[row],question="Which part changed?")
        result = operate(MockCare(), "assistant", data, Guidance)
        self.assertIn("Inlet seal", result.relevantContext)
        self.assertIn("Simulated report", result.relevantContext)

    def test_provider_failure(self):
        provider = Mock()
        provider.generate.side_effect = TimeoutError()
        with self.assertRaises(HTTPException) as err:
            operate(provider, "report", Note(notes="Fictional note"), Report)
        self.assertEqual(err.exception.status_code, 503)

    def test_invalid_provider_output(self):
        provider = Mock()
        for value in ["broken", '{"summary":1}', '{"unexpected":"value"}']:
            provider.generate.return_value = value
            with self.assertRaises(HTTPException) as err:
                operate(provider, "summary", History(profile="Washer", records=[]), Summary)
            self.assertEqual(err.exception.status_code, 502)

    @patch("care.completion")
    def test_remote_adapter_offline(self, transport):
        transport.return_value = (json.dumps({"summary":"Selected mock summary"}), {})
        data = History(profile="Washer",records=[VISIT])
        for name in ["groq","gemini"]:
            result = operate(RemoteCare(name,"test-model"), "summary", data, Summary)
            self.assertEqual(result.summary,"Selected mock summary")
            provider, model, prompt, cap = transport.call_args.args
            self.assertEqual((provider,model),(name,"test-model"))
            self.assertIn("Inspected drum",prompt)
            self.assertGreater(cap,0)
