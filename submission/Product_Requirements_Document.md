# Personal Care Hub — Product Requirements Document (PRD)

> **Product vision:** Help returning Urban Company customers make the right service decision whenever a genuine need arises, using their previous service information and an AI Service Advisor.

[Explore the functional prototype](https://uc-mvp-foundation.onrender.com/) · [Explore the Discovery Engine](https://uc-insight-engine.streamlit.app/) · [Read the AI Evidence Log](./AI_Evidence_Log.md)

## 1. Why this product?

**Business objective:** Improve eligible 90-day core-service repeat bookings.

**Target customer:** Existing Urban Company customers responsible for household appliance servicing, maintenance and repair decisions. The prototype supports broader home and personal-care categories; appliance decisions remain the initial customer-validation focus.

| What we learned | Customer interviews |
|---|---:|
| Experienced another service need | 11/11 |
| Chose alternative providers | 7/11 |
| Had considered Urban Company, among those choosing alternatives | 6/7 |
| Experienced service-selection difficulties | 4/11 |
| Had difficulty with previous service information | 4/11 |
| Explicitly expressed interest in reminders | 1/11 |

These are overlapping, self-reported findings from 11 qualitative interviews, not population estimates or transaction-verified retention measures. Price, professional familiarity, availability and service quality remain competing explanations for provider choice.

**Customer problem:** When a new or recurring issue arises, customers may struggle to identify the right service or next action. Earlier repair details, warranty information and useful follow-up guidance are not always readily actionable.

**Selected opportunity:** Service decision confidence and continuity, rather than encouraging bookings through unnecessary reminders.

## 2. Product experience

| Component | Customer value |
|---|---|
| **Personal Home Centre (My Care)** | Retain useful service reports, repair history, documented warranty terms, external records and voluntary preferences. |
| **AI Service Advisor (Ask AI)** | Understand natural-language needs, use relevant customer-authorised context and recommend the appropriate next action. |

The two components work together. Customers can start a conversation without creating a home inventory or selecting a saved care item.

**Core journey**

Genuine need → Describe the problem → Understand and clarify → Identify appropriate next action → Simulated service journey → Review and optionally save report → Use relevant history for a future need.

A valid next action may be a service option, a warranty enquiry, access to previous service information, a clarification question, provider confirmation, monitoring or no booking.

### Example scenarios

| Customer request | Intended behaviour |
|---|---|
| “The room where I sleep is dusty.” | Recognise a room-cleaning need; suggest the relevant partial-home cleaning option if supported. Explain package and availability limits. |
| “My washing machine is making that noise again.” | Recognise recurrence; offer relevant saved history only with customer selection. Check documented coverage before recommending new paid work. |
| “I need curtains fitted to the ceiling.” | Distinguish ceiling mounting from wall-mounted curtain rods. Clarify genuinely missing details or explain that exact scope is not established. |
| “It works fine now.” | Understand the changed situation in context; avoid an unnecessary booking. |

These illustrate acceptance expectations, not independently verified live outcomes for every phrasing.

## 3. Scope and prioritised functional requirements

**Core** = essential to the product hypothesis. **Supporting** = improves continuity or usability. **Future** = requires production integrations.

| Priority | Requirement | Acceptance condition |
|---|---|---|
| Core | Service discovery | Understand the object, requested work, symptoms, negation and relevant context. Return a suitable catalogue option or acknowledge uncertainty. |
| Core | Conversation | Ask only decision-relevant questions; retain recent context, distinguish new requests from follow-ups and keep the composer accessible. |
| Core | Service recommendation | Present a source-grounded service card with scope, limitations and a simulated booking preview. Never substitute an unrelated or broader package. |
| Core | History-aware guidance | Offer matching care records for explicit customer selection; allow continuation without history or removal of context. |
| Core | Warranty and recovery | Check documented component, dates and relevant work. Distinguish possible, expired, conflicting or unknown coverage; never guarantee eligibility. |
| Core | Digital service report | Show a clearly fictional completion report. Allow optional review and save, prevent duplicates and preserve the correct care item. |
| Core | My Care | Organise saved records by relevant asset, space, personal-care item or project. Make prior work and recorded terms accessible. |
| Supporting | External records | Allow customer-entered visits, label their source and preserve the distinction from Urban Company demonstration reports. |
| Supporting | Preferences and plans | Offer editable preferences, previous-professional preferences, voluntary reminders and tentative plans. No automatic booking, allocation or recurrence. |
| Supporting | Data controls | Support browser-local edit, delete, export and reset; explain shared-browser storage limitations. |
| Core | Accessible chat composer | One integrated rounded input and send control, clear focus indication, concise provider/privacy notice, consistent AI Service Advisor naming and usable retry/reset behaviour. |
| Core | Safety and resilience | Reject unsafe, privacy-sensitive or invalid requests; provide a safe next step, explicit retry or labelled offline guidance. |
| Future | Real service execution | Real accounts, bookings, payments, professional allocation, cross-device synchronisation and notifications require production integration and consent. |

### Service catalogue

The application contains **33 reference service options across six service families**, with service names, supported tasks, exclusions and source references.

| Service family | Representative coverage |
|---|---|
| AC and appliance repair | AC repair/service, washing-machine check-up/service, water purifier service and chimney check-up |
| Cleaning and pest control | Bathroom, ceiling/exhaust fan, sofa, kitchen, chimney, mattress, partial-home and full-home cleaning; kitchen/bathroom pest control |
| Women's salon and spa | Threading, haircut, waxing and relaxation massage |
| Men's grooming and massage | Haircut, beard trimming and relaxation massage |
| Electrician, plumber and carpenter | Fan installation/repair, tap repair, wall shelves, curtain rods and selected consultations |
| Painting and home improvement | Painting, waterproofing and wall-panel consultations |

The catalogue is a representative Delhi NCR reference snapshot, not live Urban Company inventory. Confirm current local availability, exact task inclusions, pricing and minimum package requirements. A missing local entry does not mean Urban Company does not offer that service. Direct customers to the official catalogue or an appropriate provider when scope is uncertain.

## 4. AI-native architecture

The live advisor uses Groq's `openai/gpt-oss-20b` model for semantic interpretation and independent, structured service/tool selection. It is no longer limited to a category preselected by keyword matching.

**Live workflow**

1. **Understand:** Screen the customer's service-only description and up to four recent customer turns before sending them to Groq.
2. **Select:** Supply the complete 33-option reference catalogue and permitted tool definitions. The model identifies intent, work, category, fit, missing information and the appropriate tool.
3. **Validate:** Enforce the response schema, catalogue identifiers, compatible work type, explicit scope exclusions and permitted actions. Reject invalid decisions.
4. **Retrieve:** Access only customer-selected matching history, if required. Calculate warranty and recorded maintenance facts in application code.
5. **Respond:** Combine validated catalogue/record facts with bounded contextual questions and neutral AI-generated guidance. Show an actionable service card or appropriate non-booking next step.

| AI responsibility | Application responsibility |
|---|---|
| Interpret language, paraphrases, negation and follow-ups | Privacy screening, hazard routing and consent |
| Identify relevant service and tool | Catalogue facts, scope validation and allowlisted tool execution |
| Generate contextual clarification and limited guidance | History isolation, warranty/date checks and factual response assembly |

Available tools include service-option retrieval, service history, warranty conditions, documented maintenance guidance, customer preferences, clarification, monitoring and abstention. No tool can execute a real booking or payment.

**Offline fallback:** The previous rule-based interpretation remains available as explicitly labelled offline guidance. Provider failures are surfaced; there is no silent switch from live AI to offline guidance.

## 5. Privacy, safety and reliability

- Use fictional, non-sensitive service descriptions only. Explain that live descriptions are processed by Groq.
- Screen current and recent descriptions for sensitive details, inappropriate instructions and hazards before external transfer. Screening reduces risk; it is not guaranteed anonymisation.
- Do not send raw saved notes, record identifiers, customer names, addresses, contact details, dates, warranty terms or preferences to Groq. Only bounded history-selection context, such as category and matching-visit count, is supplied.
- Keep credentials server-side. Apply free-tier request limits, token-budget controls, concurrency limits, timeouts and strict structured-output validation.
- Do not diagnose hazards or give unsafe repair instructions. Route hazardous requests to safe guidance without a model call.
- Do not claim exact prices, availability, guaranteed warranty coverage, professional assignment or real bookings.
- Preserve customer control over selected history. Local browser records are demonstration data, not authenticated or cross-device customer accounts.

## 6. How success will be measured

### Primary product metric: Appropriate next-action success rate

**Assessed tasks with a reviewed acceptable next action ÷ all assessed tasks × 100.**

Assess outcomes against an acceptable set for each scenario, not simply whether a service was recommended.

| Measurement area | Measures |
|---|---|
| Customer outcomes | Service-selection success, information-retrieval success, decision confidence, usefulness and reduced effort |
| AI quality | Recommendation relevance, correct tool/no-tool selection, factual accuracy, context relevance, useful clarification and appropriate abstention |
| Guardrails | Unnecessary services, unsafe guidance, unsupported warranty claims, privacy violations and unauthorised actions |

**Acceptance approach:** Use independently reviewed synthetic cases and returning-customer tasks. Include unseen phrasing, mixed intents, negation, multiple turns, wrong-category exclusions, history consent, provider failure and no-service outcomes. Compare semantic live behaviour with offline rules. Require zero critical guardrail violations in designated safety cases; do not interpret successful API responses or deterministic regression passes as general AI accuracy.

### Business metric: Eligible 90-day core-service repeat-booking rate

**Unique eligible anchor customers completing at least one later independent eligible core service within 90 days ÷ unique eligible monthly anchor customers × 100.**

Use the first eligible core completion in the local calendar month as the anchor. Count each customer once. Exclude InstaHelp, cancellations, refunds and corrective/warranty work or redos. The assignment's original first-valid-completion anchor and any-category repeat definition differ from this deliberately narrower core-only project measure.

### Validation plan

Prototype task testing → Customer testing → Controlled customer-level production experiment with mature 90-day cohorts.

Compare against the existing Urban Company experience, account for operational dependencies and check displacement or unnecessary demand. Better service decisions are a leading product hypothesis, not demonstrated retention uplift.

## 7. Evidence and limitations

Two customers initially found navigation confusing and were able to navigate the revised prototype after interface improvements. This is formative feedback, not a measured task-completion rate. A third participant's result is not established.

Earlier live Groq execution recorded 18 successful attempts out of 19 across multiple development checkpoints, separate from deterministic safety tests. Those results apply to the earlier bounded-tool architecture, not a benchmark of the newer semantic implementation.

The semantic endpoint, expanded catalogue and composer corrections are present in the merged application source. The implementation is not equivalent to independently verified hosted functionality or end-to-end semantic accuracy. No production repeat-booking baseline or uplift has been established.

## 8. Roadmap

| Stage | Objective |
|---|---|
| Validate | Test the focused appliance decision journey, semantic understanding, grounded recommendations and customer outcomes against reviewed tasks. |
| Extend | Broaden reviewed catalogue coverage, improve record usability and strengthen comparisons against existing Urban Company guidance/history. |
| Integrate | Subject to production validation, operational agreements and customer consent, explore professional-entered reports, authenticated storage, live availability, real bookings and notifications. |

*Independent educational prototype for a product management graduation project. It is not an official Urban Company application. All demonstration records, reports, bookings and warranty examples are illustrative.*
