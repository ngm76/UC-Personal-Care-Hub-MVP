import unittest

from advisor import AdvisorMock
from workflow import Feedback, Turn, Workflow


class AdvisorTests(unittest.TestCase):
    def setUp(self):
        self.flow = Workflow(AdvisorMock())

    def ask(self, request, detail):
        first = self.flow.turn(Turn(message=request))
        self.assertEqual(first.answer.kind, "follow_up")
        result = self.flow.turn(Turn(session=first.session, message=detail))
        self.assertEqual(result.answer.brief.request, request)
        self.assertIn("unverified", result.answer.uncertainty)
        return first, result

    def test_curtain_title_is_not_scope_confirmation(self):
        first, result = self.ask("I need a curtain track installed on the ceiling.", "Concrete with existing brackets.")
        self.assertIn("hardware", first.answer.question)
        self.assertIn("unknown", result.answer.brief.fit)
        self.assertIn("project brief", result.answer.brief.source)

    def test_appliance_repair_vs_assessment(self):
        first, result = self.ask("My washing machine needs repair.", "It stops on spin.")
        self.assertIn("washing machine", first.answer.question)
        self.assertIn("outside", result.answer.brief.fit)
        self.assertIn("Fictional", result.answer.brief.source)

    def test_cleaning_scope_and_extra_work(self):
        for detail, expected in [("Routine hard floors only.", "lists hard-floor"),
                                 ("A stain on the hard floor.", "does not establish")]:
            first, result = self.ask("Clean a living room.", detail)
            self.assertIn("surfaces", first.answer.question)
            self.assertIn(expected, result.answer.brief.fit)

    def test_unlisted_work(self):
        first, result = self.ask("I need a bench refinished.", "Outdoor wood.")
        self.assertIn("material", first.answer.question)
        self.assertIsNone(result.answer.brief.catalogue_id)

    def test_mixed_request(self):
        _, result = self.ask("Install curtains and repair a washer.", "Apartment.")
        self.assertIsNone(result.answer.brief.catalogue_id)

    def test_known_mount_filters_quick_replies(self):
        first = self.flow.turn(Turn(message="Install a ceiling-mounted curtain track."))
        self.assertTrue(first.answer.choices)
        self.assertFalse(any("wall" in value.lower() for value in first.answer.choices))

    def test_negative_normal_operation(self):
        _, result = self.ask("Repair a washer.", "It is not working normally.")
        self.assertEqual(result.answer.brief.catalogue_id, "washer-assessment")

    def test_workbook_washer_noise(self):
        for timing in ["Only during the spin cycle", "Throughout the wash", "Not sure"]:
            first, result = self.ask("My washing machine makes a loud noise when it spins.", timing)
            self.assertIn(timing, first.answer.choices)
            self.assertIn(timing, result.answer.brief.detail)
            self.assertIn("error code", result.answer.brief.next_step)
            self.assertIn("cause", result.answer.uncertainty.lower())

    def test_resolved_need(self):
        _, result = self.ask("Repair a washing machine.", "It is working normally.")
        self.assertIsNone(result.answer.brief.catalogue_id)
        self.assertIn("No current service need", result.answer.brief.fit)

    def test_skip_and_session_handoff(self):
        first = self.flow.turn(Turn(message="Install a curtain rod."))
        self.assertIsNone(self.flow.requirement_context(first.session))
        self.assertEqual(self.flow.turn(Turn(session=first.session, message="Unsure")).answer.kind, "insufficient")
        result = self.flow.turn(Turn(session=first.session, message="skip"))
        self.assertEqual(result.answer.brief.detail, "Unspecified")
        context = self.flow.requirement_context(first.session)
        self.assertEqual(context, result.answer.brief)
        context.category = "Another category"
        self.assertNotEqual(self.flow.requirement_context(first.session).category, context.category)
        self.assertEqual(self.flow.feedback(Feedback(session=first.session, value="helpful")), {"value":"helpful"})

    def test_hazard_short_circuit(self):
        first = self.flow.turn(Turn(message="Repair a washing machine."))
        result = self.flow.turn(Turn(session=first.session, message="It is sparking."))
        self.assertEqual(result.answer.kind, "boundary")
        self.assertIsNone(self.flow.requirement_context(first.session))

    def test_curtain_continues_after_recommendation(self):
        first, result = self.ask("I need a curtain track installed on the ceiling.", "Plaster ceiling; no hardware yet.")
        next_turn = self.flow.turn(Turn(session=first.session, message="Can the installer supply hardware?"))
        self.assertEqual(next_turn.session, first.session)
        self.assertEqual(next_turn.answer.brief.detail, result.answer.brief.detail)
        self.assertEqual(next_turn.answer.brief.request, result.answer.brief.request)
        self.assertIn("hardware supply", next_turn.answer.brief.next_step)
        self.assertIn("scope unknown", next_turn.answer.brief.fit)
        changed = self.flow.turn(Turn(session=first.session, message="Actually I want wall mounting instead."))
        self.assertIn("wall mounting instead", changed.answer.brief.detail)
        quoted = self.flow.turn(Turn(session=first.session, message="How much will it cost?"))
        self.assertEqual(quoted.answer.brief.detail, changed.answer.brief.detail)
        self.assertIn("written quote", quoted.answer.brief.next_step)

    def test_curtain_does_not_repeat_known_details(self):
        first = self.flow.turn(Turn(message="Install a curtain track on a plaster ceiling; no hardware yet."))
        self.assertIn("installation scope", first.answer.question)
        self.assertNotIn("made of", first.answer.question)

    def test_curtain_cleaning_alternative_is_not_installation(self):
        first, _ = self.ask("I need a curtain track installed on the ceiling.", "Plaster ceiling; no hardware yet.")
        changed = self.flow.turn(Turn(session=first.session, message="Can I just clean it instead?"))
        self.assertIsNone(changed.answer.brief.catalogue_id)
        self.assertIn("not a match", changed.answer.cards[0].explanation)
        follow = self.flow.turn(Turn(session=first.session, message="What would it cost?"))
        self.assertIsNone(follow.answer.brief.catalogue_id)

    def test_safety_boundary_does_not_turn_into_recommendation(self):
        first = self.flow.turn(Turn(message="Install curtains on the ceiling."))
        self.assertEqual(self.flow.turn(Turn(session=first.session, message="There is a gas leak")).answer.kind,"boundary")
        for message in ("What about hardware?", "Can I book?"):
            self.assertEqual(self.flow.turn(Turn(session=first.session, message=message)).answer.kind,"boundary")
