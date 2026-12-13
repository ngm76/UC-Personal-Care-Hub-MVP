# PRD v1.1 — Release acceptance addendum

Applies together with the centrally reviewed PRD v1.0; no change to its product hypothesis, F01–F20 identifiers, privacy whitelist, RET-90-CORE v0.3, assignment reconciliation or simulation boundary. Primary research and hero journey selection remain provisional. This is a working reconciliation, not release approval.

## F01–F20 reconciliation

| ID | Evidence in code | Release status / limitation |
|---|---|---|
| F01 | Four destinations; six-family discovery on Home; saved records and plans | Prior navigation regression passed; latest visual review pending |
| F02 | 15 reference options; six family tiles | Representative journeys passed at d2f89c9; exact local SKU scope not certified |
| F03 | Local regex intent extraction, bounded category/signals and conversation state | Representative offline cases passed; broad paraphrase understanding not established |
| F04 | Explicit purifier installation, scope questions, mixed-intent and hazard rules | Prior regression passed; new ambiguity cases and live evaluation pending |
| F05 | Source-labelled catalogue and service brief, scope uncertainty/abstention | Partial: bounded options, not exhaustive SKU matching |
| F06 | Local demo preview, confirm/cancel and synthetic reference | Representative offline journey passed |
| F07 | Simulated completion and in-app report notice | Session demonstration; not real notification or durable booking inbox |
| F08 | Category-specific report fields and fictional completed-work fixtures | Latest fields committed; browser/visual verification pending |
| F09 | Optional review/save, stable ID, duplicate prevention | Prior representative save and reload passed; no automatic import |
| F10 | Subject timelines for asset, space, personal care and project | Representative records passed; category filtering and full search not certified |
| F11 | Customer-reported external visit, explicit service-type selector | Legacy external entry passed; new-category external scenarios need verification |
| F12 | Washer/purifier component/date checks, conflicting periods abstain | Partial: non-appliance and work-level coverage not established; provider review required |
| F13 | Explicit selected history or opt-out, scoped backend and category switch | Prior washer/purifier isolation passed; new same/cross-category scenarios pending |
| F14 | Fixed non-sensitive preference list, category applicability | Partial: per-visit reuse for each category not verified |
| F15 | Source-labelled demo professional preference | Prior regression passed; no allocation or availability guarantee |
| F16 | User-chosen dates; documented monitoring where available | Partial: no automatic care schedule or push; other maintenance guidance unknown |
| F17 | Local edit/delete/export/reset and conflict handling | Legacy controls passed; new category and shared-device review pending |
| F18 | Hazard bypass, strict schema, rate limits, validation and retry/browse message | Offline safety regression passed; live/provider failure and usability review pending |
| F19 | Synthetic labelled browser/Python fixtures; bounded live evaluation scripts | Partial: latest execution, central event mapping and customer task results pending |
| F20 | No real booking, payment, provider contact or push | Intentionally deferred |

## Release evidence

- Accepted committed checkpoint: 9622b41; latest release candidates require new full offline and live runs.
- Reported earlier local results: 49 Python tests and browser regression including one representative end-to-end journey per family (not all subtypes).
- Live family run: six synthetic Groq turns and deterministic hazard bypass. Separate continuity run: up to six live turns for selected history, warranty, explicit installation and ambiguity. Do not run against paid quota or print credentials.
- Inspect screenshots and conduct a manual fresh-browser mobile walkthrough before central acceptance. Check source labels, usable navigation, no automatic enrolment and no inappropriate booking.
- Render Free: retain pinned Python, one worker, disabled auto-deploy and operator endpoint, server-only key. Do not move main or deploy until central acceptance.
- No customer retention, task success, production baseline or uplift has been observed. All demo visits, corrective/warranty work and simulated actions remain excluded from eligible repeat measurement.

## Final customer experience correction — implementation pending execution review

Central review accepted live Evaluations A and B (12 live calls + 1 deterministic safety case, see P04-evidence.md) and identified a tap-leak routing failure plus Home, My Care and external-record usability gaps. The development correction adds broader tap/drain and subtype matching, specific scope questions, grouped care items, real saved report and plan summaries, local-only external-note drafting, and a full AI-to-booking-to-report-to-history regression. All added/changed paths require execution and mobile walkthrough confirmation. No new catalogue entries, model provider, production integration or retention result was added. F02–F05 and F08–F18 are affected; the original limitations on catalogue completeness, warranty eligibility, maintenance schedules, preference reuse, session-only simulated bookings, measurement and production integrations remain. Final central acceptance remains pending.


## Final functional connections — committed, execution pending

Original F01–F20 acceptance criteria retained. The new local flows do not add provider fields, production actions or automatic demand generation. Report fixtures are expressly fictional, not UC coverage policy.

| ID | Latest reconciliation |
|---|---|
| F01 | Four destinations, discovery-first Home and saved care summaries; previous browser suite passed, latest overlay and functional changes require rerun. |
| F02 | Six families / 15 reference options; prior 20/20 discovery suite, source scope remains bounded. |
| F03 | Enumerated local intent and multi-turn context; prior labelled synthetic cases passed, not general semantic accuracy. |
| F04 | Problem-specific clarification, unsupported and safety boundaries; prior synthetic cases passed. |
| F05 | Bounded recommendation, source/scope and brief; city availability and exhaustive SKU matching unverified. |
| F06 | Simulation preview, explicit optional preferences and selected item; new connections untested. |
| F07 | Session-only simulated completion notice, no production inbox. |
| F08 | Fictional representative work, observations, materials, guidance and explicitly illustrative terms; all 15 fixtures; latest rendering pending. |
| F09 | Optional save and duplicate prevention; same-item preselection on return, explicit save confirmation; verify again. |
| F10 | Grouped subject and category history; no exhaustive search. |
| F11 | Customer-reported local external draft; unknown fields optional, provenance preserved. |
| F12 | Existing washer/purifier component and date gates unchanged; non-appliance terms shown only from selected evidence, coverage remains unconfirmed; no automatic entitlement. |
| F13 | Consent, same-item and cross-category isolation; previous browser and live tests passed, latest regression pending. |
| F14 | Compatible preferences visible during discovery and preview; opt-in per visit, none passed to model; verify decline and isolation. |
| F15 | Explicit request for a recorded alias in compatible preview; not allocation; clear plan preserves professional preference, removal via checkbox. |
| F16 | Latest report guidance in My Care, customer dates only, optional plan-to-service path; no automatic booking or notifications. |
| F17 | Edit/delete/reset/export and stale advice invalidation; edit of work/materials invalidates older structured guidance and coverage; latest regression pending. |
| F18 | Existing hazard bypass, whitelist, schema and retry remain; no new provider route. |
| F19 | Existing task observation framework and labelled tests; latest integration fixture added. Canonical production event integration remains unverified. |
| F20 | Deferred: real bookings, payment, push, allocation, professional reporting, voice/photo. |

### Measurement mapping (reuse existing PA-P03 / PA-P04–P06 framework)

Use consented synthetic task observations and existing customer testing rubric, not a new telemetry pipeline. Observe: recommendation reviewed and appropriate scope selected (service-selection success); demo preview confirmed/cancelled (task success, not conversion or real booking); report reviewed/saved (usefulness and recall); guidance viewed and voluntary plan saved/edited/cleared (genuine-need recognition, no imposed date); compatible preference or professional applied/declined (choice and task success); selected history retrieved with relevant evidence and no unrelated records (grounded response and privacy guardrail); recovery route with no sales CTA (appropriate no-booking). Record task attempts, independent completion, assistance, usefulness, confidence and labelled AI outcomes using existing observation sheets. No customer results recorded. RET-90-CORE v0.3 remains future eligible independent real core-service completions within 90 days; exclude simulated bookings, corrective and warranty visits. Exact PA-P03 event-ID integration is not certified.

## Final usability correction (execution pending)

F01–F18 implementation retained; simplified care navigation, compact history, optional detailed reports, single preference selection with editable preview, stable care-item renaming, valid future dates and electrical fan consultation routing. New fan cases and consent/date/rename/browser assertions are committed, not yet end-to-end verified. F19 customer observation and F20 production exclusions unchanged. No new catalogue SKU, provider payload field or retention metric.

Direct JavaScript function verification of checkpoint 4d320a7: 19 assertions passed (four electrical fan phrasings, hazard and bare-fan routing, tap/purifier controls, date validity and exclusion, distinct legacy display names without mutation, preference category isolation and all 15 report fixtures). These are direct function checks with stubbed browser globals, not HTTP/browser/Groq or visual acceptance. Full regression, current screenshot review and optional free-tier live fan verification remain pending.
