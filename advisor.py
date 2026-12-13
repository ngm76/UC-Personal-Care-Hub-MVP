"""Offline catalogue interpretation. Listed scope and request fit are separate facts."""
import json
import re
from pathlib import Path

from workflow import Card, MockProvider, Question, Recommendation, RequirementBrief

CATALOGUE = json.loads(Path(__file__).with_name("advisor_catalogue.json").read_text(encoding="utf8"))
UNKNOWN = "Availability, location coverage, price and warranty are unverified."


def mentions(text, terms):
    return any(re.search(r"\b" + re.escape(term) + r"\b", text, re.I) for term in terms)


def candidates(text):
    return [entry for entry in CATALOGUE
            if mentions(text, entry["objects"]) and mentions(text, entry["actions"])]


def select_entry(request, detail=""):
    matches = candidates(request + " " + detail)
    return matches[0] if len(matches) == 1 else None


class AdvisorMock(MockProvider):
    def generate(self, context):
        request = context["request"]
        detail = context["message"] if context["question"] else ""
        previous = context.get("previous_detail", "")
        continuing = context.get("previous_kind") == "recommendation"
        # Follow-up questions are not newly supplied facts.
        asks_scope = continuing and bool(re.search(r"^(?:what|which|where|when|why|how|can|could|should|would|will|is|are|do|does|did)\b|\?$", detail.strip(), re.I))
        changed = continuing and not asks_scope and bool(detail.strip())
        supplied_detail = previous if asks_scope else (("Earlier: " + previous[:155] + "; latest: " + detail[:210]) if changed and previous and previous != "Unspecified" else ("Unspecified" if detail.casefold() == "skip" else detail))
        entry = select_entry(request, supplied_detail)
        # Cleaning instead of fitting is not a match for an installation listing.
        cleaning_alternative = continuing and bool(re.search(r"\b(?:clean|wash|dust|scrub)(?:ing|ed)?\b", detail, re.I)) and bool(re.search(r"\b(?:instead|rather|only|just)\b", detail, re.I)) and not bool(re.search(r"\b(?:not|don't|do not)\b.*\bclean", detail, re.I))
        if cleaning_alternative:
            entry = None
            supplied_detail = ("Earlier: " + previous[:155] + "; latest request: " + detail[:210]) if previous else detail
        elif continuing and "latest request:" in previous and re.search(r"\b(?:clean|wash|dust|scrub)", previous.rsplit("latest request:",1)[-1], re.I) and asks_scope:
            entry = None
        no_need = mentions(request + " " + detail, ["nothing needs fixing", "no service needed", "no service is needed",
                  "no longer needed"])
        combined_text = (request + " " + supplied_detail).lower()
        if "working normally" in combined_text and not re.search(r"(?:not|isn.t|stopped|no longer)\s+(?:working|operating) normally", combined_text):
            no_need = True
        if no_need:
            entry = None
        washer_noise = bool(entry and entry["id"] == "washer-assessment" and
                            mentions(request + " " + detail, ["noise", "noisy", "rattles", "rattling"]))
        if not context["question"]:
            if entry:
                specific = mentions(request, ["ceiling", "wall", "front load", "hard floor"])
                question = entry["alternate" if specific else "question"]
            elif no_need:
                question = "Is there a specific concern you want to clarify? Enter skip if the issue is resolved."
            elif mentions(request, ["fridge", "refrigerator", "dishwasher", "oven", "appliance"]):
                question = "Which appliance is involved, and what issue have you noticed during normal use?"
            elif mentions(request, ["paint", "painting", "refinish", "refinished", "repaint"]):
                question = "What material and surface do you want worked on, and what finish are you looking for?"
            else:
                question = "Which item or surface needs attention, and what work do you want done?"
            options = []
            if entry:
                options = entry["answers_alt" if specific else "answers"]
                if washer_noise:
                    question = "When do you hear the noise during a normal wash?"
                    if mentions(request, ["spin", "spins", "spinning"]):
                        question = "You mentioned spinning. Is the noise limited to the spin cycle?"
                    options = ["Only during the spin cycle", "Throughout the wash", "Not sure"]
                if entry["id"] == "curtain-install" and mentions(request, ["ceiling", "wall"]):
                    placement = "ceiling" if mentions(request, ["ceiling"]) else "wall"
                    material_known = mentions(request, ["concrete", "plaster", "wood", "gypsum", "brick"])
                    hardware_known = bool(re.search(r"\b(?:no hardware|no brackets|no fixings|have (?:the |my )?(?:hardware|brackets|track|rod|fixings)|hardware supplied)\b", request, re.I))
                    if material_known and hardware_known:
                        question = "You have described the mounting surface and hardware. Would you like to check the exact installation scope or an alternative?"
                        options = ["Check installation scope", "Explore alternatives"]
                    elif material_known:
                        question = "Do you already have the mounting hardware, or would the installer need to supply it?"
                        options = ["I have the hardware", "No hardware yet", "Not sure"]
                    elif hardware_known:
                        question = f"What is the {placement} made of?"
                        options = [f"Concrete {placement}", f"Plaster {placement}", "Not sure"]
                    else:
                        question = f"What is the {placement} made of, and do you already have the mounting hardware?"
                        options = [f"Concrete {placement}; I have the brackets", f"Plaster {placement}; no hardware yet", "Not sure"]
            elif no_need:
                options = ["No service needed", "Skip"]
            return Question(kind="follow_up", question=question, choices=options).model_dump_json()
        if not continuing and not washer_noise and detail.casefold().strip(".?! ") in {"unsure", "unknown", "not sure", "i don't know", "i am not sure"}:
            return Question(kind="insufficient", choices=["Skip"], question="What do you already know about the item or the result you want? You can say ‘skip’ to proceed with unknowns.").model_dump_json()

        combined = request + " " + supplied_detail
        scope = entry["scope"] if entry else "No single entry in the supplied examples establishes the requested scope."
        source = entry["source"] if entry else "Local prototype catalogue"
        next_step = entry["next"] if entry else "Share your requirement with a service contact and ask for written scope confirmation before choosing."
        if entry and entry["id"] == "curtain-install":
            fit = "Related listing; exact installation scope unknown."
        elif entry and entry["id"] == "floor-clean" and mentions(combined, ["hard floor", "hard floors", "tile floor", "tile floors"]) and not mentions(combined, ["stain","stains","upholstery","sofa","carpet","deep"]):
            fit = "The example lists hard-floor cleaning. Any additional requirements still need confirmation."
        elif entry and entry["id"] == "floor-clean" and mentions(combined, ["upholstery", "sofa", "carpet", "stain", "stains"]):
            fit = "The sample entry only describes routine hard-floor cleaning. It does not establish coverage for the additional surface or stain."
        elif entry and entry["id"] == "washer-assessment" and mentions(combined, ["repair", "replacement", "fix"]):
            fit = "Assessment is listed in the example. A repair or replacement is outside the stated example scope."
        elif entry:
            fit = "Related example only; coverage of the full request needs confirmation."
        else:
            fit = "No clear catalogue match."
        if cleaning_alternative:
            next_step = "No verified cleaning option for that specific item is established here. Ask a provider who covers that work; do not book installation for cleaning."
        if no_need:
            fit = "No current service need established."
            next_step = "You can leave this here unless a concrete need arises."
        if washer_noise:
            next_step = "If the sound persists, consider a qualified inspection. Share the machine type, when the sound occurs and any error code already displayed."
        if continuing and entry and entry["id"] == "curtain-install" and not no_need:
            if re.search(r"hardware|bracket|track|rod|fixing|anchor|mount|ceiling|wall|plaster|concrete", detail, re.I):
                next_step = "Ask the installer to confirm the mounting surface, suitable fixings, track or rod, and whether hardware supply is included. Do not buy or fit hardware until suitability is confirmed."
            elif re.search(r"price|cost|charge|pay|quote|available|availability|book", detail, re.I):
                next_step = "Confirm the exact mounting scope, hardware supply, local availability and a written quote with the installer before booking."
            elif re.search(r"alternative|instead|other option", detail, re.I):
                next_step = "Ask whether a different mounting arrangement is suitable for your property. Confirm scope before selecting any related listing."
        brief = RequirementBrief(request=request, detail=supplied_detail, category=entry["topic"] if entry else "Unclassified",
                                 catalogue_id=entry["id"] if entry else None, source=source, scope=scope,
                                 fit=fit, next_step=next_step)
        if entry:
            reason = {
                "curtain-install": "The installation listing is a possible starting point. Its title alone does not say which fittings or mounting surfaces it covers.",
                "washer-assessment": "The sample entry covers checking a washer fault. It gives you a category to ask about before agreeing to repairs.",
                "floor-clean": "The cleaning example is limited to accessible hard floors. Surface and treatment determine whether it fits."
            }[entry["id"]]
        else:
            reason = "The available descriptions do not support recommending a specific service for this request."
        uncertainty = UNKNOWN
        if continuing and entry and entry["id"] == "curtain-install":
            reason = ("Your recorded details: " + supplied_detail[:225] + ". The related listing does not verify the requested mounting or hardware scope.")
        if cleaning_alternative:
            reason = "You are asking about cleaning rather than installation. The existing installation listing is not a match."
        if washer_noise:
            reason = f"You described unusual washer noise. Timing reported: {supplied_detail[:125]}. An inspection can help identify its cause."
            uncertainty = "The cause, need for repair and cost are unknown. Service availability and warranty coverage are unverified."
        return Recommendation(kind="recommendation", cards=[Card(title=entry["title"] if entry else "Clarify the service scope",
                              explanation=reason)], uncertainty=uncertainty, brief=brief).model_dump_json()
