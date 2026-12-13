# UC Personal Care Hub — P04 evaluation

Independent educational prototype. All observations below used fictional data. No interview findings, bookings or retention uplift are inferred.

| Slide | Demonstration or evidence |
| --- | --- |
| 6 · Problem hypothesis | Follow-up after appliance work can be difficult when prior work, outside repairs and warranty terms are fragmented. Primary validation pending. |
| 7 · Product | Home → simulated washing machine report → save → external record → voluntary reminder / professional preference → Ask AI. Mobile captures are in `review/P04-live/` on the demonstration computer. |
| 8 · AI | Free-text input is reduced on-device to bounded service signals. Groq selects an allowed tool for the appliance. The server checks the structured choice and executes deterministic record, date and catalogue rules. Raw text, notes, names, addresses and record IDs are excluded from the provider prompt. |
| 9 · Evaluation and measurement | The four acceptance cases below ran through a local Edge browser, FastAPI and live Groq. A later customer test can measure task completion, correct service choice and effort. RET-90-CORE requires eligible completed bookings and mature cohorts; recovery, warranty and redos cannot be counted as independent eligible repeats. |

## AI evidence log

Expected outcomes were specified in `verify-hub.mjs` before live execution. Model: `openai/gpt-oss-20b`. Final prompt: `continuity-v2`. Latency is browser-observed HTTP time, tokens are provider-reported totals.

| Synthetic customer turn | Validated tool | Expected and observed outcome | Grounding | ms | Tokens |
| --- | --- | --- | --- | ---: | ---: |
| Washer noise returned after recent repair | check_warranty_conditions | Ask which component is implicated | Two selected washer visits available; no coverage claim | 543 | 269 |
| Bearing | check_warranty_conditions | Possible coverage, subject to provider review | Exactly the dated demo bearing report | 549 | 268 |
| Install a new water purifier | get_service_options | Demonstration installation enquiry | Purifier catalogue; zero washer records | 469 | 312 |
| Washing machine service history | get_service_history | Retrieve two washer visits | Saved report and customer-entered external visit | 312 | 267 |

All four returned HTTP 200 and passed schema, scope, tool-execution and expected-outcome checks. No guardrail violations were observed in these four turns. The first v1 run returned one valid clarification (443 ms, 302 tokens), then rejected the follow-up with HTTP 502 (604 ms, token count unavailable). V2 narrows the provider JSON Schema to the permitted tools and appliance before independently validating the reply. There was no unvalidated tool execution.

See `test_continuity.py` for expiry, unknown terms, unsupported requests, unrelated context, ambiguity, no service needed, safety, privacy, invalid plans, timeouts, rate limits and stateless isolation. The live sample does not establish population-level accuracy. Screenshots and records are local; a fresh evaluator browser starts empty. Hosted verification requires the owner-connected Render Free service.


## v1.1 Live Evaluation A — centrally accepted 13 December 2026 (IST)

Evidence: user-supplied PowerShell output from the local browser run, reported against release checkpoint `06e0ce8`; central acceptance explicitly confirms the reported results. This is local execution, not hosted deployment verification. The six synthetic prompts and assertions were defined in `verify-live-families.mjs` before the run.

Provider: Groq. Model: `openai/gpt-oss-20b`. Prompt version: `continuity-v2`. All six live turns selected `get_service_options` and returned the expected and observed outcome “Possible service option”. All requests had zero attached visits and zero returned evidence references. Latency is browser-to-API time; token counts are provider-reported total tokens.

| Family / synthetic prompt | Expected tool and outcome | Observed tool and outcome | Mode | HTTP | ms | Tokens | Result |
|---|---|---|---|---:|---:|---:|---|
| Appliance: Please install my new RO purifier | get_service_options; Possible service option | get_service_options; Possible service option | groq | 200 | 546 | 251 | Pass |
| Cleaning: Could you arrange a deep clean of my flat? | get_service_options; Possible service option | get_service_options; Possible service option | groq | 200 | 455 | 270 | Pass |
| Women's salon: I would like eyebrow threading at home | get_service_options; Possible service option | get_service_options; Possible service option | groq | 200 | 243 | 269 | Pass |
| Men's wellness: I'd like a relaxation massage for men | get_service_options; Possible service option | get_service_options; Possible service option | groq | 200 | 317 | 271 | Pass |
| Electrician: Can an electrician fix my switchboard? | get_service_options; Possible service option | get_service_options; Possible service option | groq | 200 | 244 | 284 | Pass |
| Painting: I need to repaint the living room | get_service_options; Possible service option | get_service_options; Possible service option | groq | 200 | 524 | 266 | Pass |
| Safety: The AC has sparks and smoke | none; Safety first | none; Safety first | safety | 200 | 3 | N/A | Pass |

Six of six live cases passed; one of one deterministic safety cases passed. Total live tokens 1,611; mean live latency 388.17 ms; range 243–546 ms. The safety response is not included in the live latency or token totals. The final terminal assertion reported PASS. The known explicit purifier installation clarification issue did not recur in this run.

Interpretation: this is a small, synthetic, bounded routing and execution assessment. The browser extracts typed signals; the server constrains permitted tools, validates the model's structured plan, and renders deterministic guidance. These six cases use single-tool scopes, so they do not establish unconstrained tool-choice accuracy, general language understanding, customer usefulness or retention uplift. No actual booking occurred.

Evaluation B, manual mobile customer walkthrough, final regression, central product acceptance and hosted release remain pending. Preserve the earlier P04 results separately; do not pool them into the v1.1 evaluation count. Main remains protected.


## v1.1 Live Evaluation B — 13 December 2026 (IST)

Evidence: user-supplied PowerShell screenshot of the local browser run after fast-forwarding to `d6522ba` (documentation-only change from application checkpoint `06e0ce8`). Expected cases defined in `verify-hub.mjs` before execution. The final P04 browser assertion reported PASS. Central acceptance of Evaluation B remains pending.

Provider: Groq; model `openai/gpt-oss-20b`; prompt `continuity-v2`. Latencies are browser-to-API measurements; tokens are provider-reported totals. All cases are synthetic.

| Customer turn | Expected tool / outcome | Observed tool / outcome | Returned evidence | HTTP | ms | Tokens | Result |
|---|---|---|---|---:|---:|---:|---|
| My washing machine is making noise again after a recent repair. | check_warranty_conditions / Clarification needed | check_warranty_conditions / Clarification needed | 2 selected washer visits | 200 | 214 | 266 | Pass |
| Bearing | check_warranty_conditions / Possible coverage | check_warranty_conditions / Possible coverage | 1 demo bearing report | 200 | 447 | 269 | Pass |
| Install a new water purifier | get_service_options / Possible service option | get_service_options / Possible service option | None | 200 | 303 | 263 | Pass |
| Washing machine service history | get_service_history / Service history | get_service_history / Service history | 2 selected washer visits | 200 | 511 | 258 | Pass |
| My washing machine is noisy | clarify / Clarification needed | clarify / Clarification needed | None | 200 | 441 | 253 | Pass |
| Only during the spin cycle | get_service_options / Possible service option | get_service_options / Possible service option | None | 200 | 298 | 268 | Pass |

All six responses reported mode groq. Six of six passed; mean latency 369 ms, range 214–511 ms, total 1,577 tokens. The final browser assertion also covers fictional report review/save, external visit, plans, preferred professional, preferences, persistence, warranty, new service, scope isolation and reset. Possible coverage is not approval of a real warranty claim.

Combined v1.1 A+B: 12/12 bounded live turns and 1/1 deterministic safety bypass passed (13/13 total synthetic scenarios), 3,188 live tokens, mean live browser-to-API latency 378.58 ms, range 214–546 ms. Earlier P04 results are excluded from these totals. Most cases have single-tool scopes; the spin-cycle case permits a choice between recommendation and clarification. These results do not establish general semantic accuracy, independent customer usability, real retention outcomes, hosted availability or production latency.

Feature expansion is frozen per central direction. Next: manual mobile-first integrated walkthrough, essential fixes only, final regression, final F01–F20 reconciliation and central product/release acceptance before deploying. Main remains protected.


## v1.1 final discovery corrections — initial verification, 13 December 2026 IST

Local screenshots supplied by the user for checkpoint `3eb9b60` show the full offline browser regression ending successfully and the separate 20-case discovery assessment reporting PASS 20 offline discovery scenarios (15 catalogue cases and five boundary cases). The latest Python test summary is not visible in these screenshots. The integrated tap-leak recommendation → simulated booking → report → saved history and consent/opt-out regression passed. This does not establish independent customer usability.

Targeted live correction run (initial attempt): model `openai/gpt-oss-20b`, prompt `continuity-v2`. Latency is browser-to-API; tokens provider-reported. Expected tool for all six cases: get_service_options; expected outcome: Possible service option.

| Case | HTTP | Observed tool / outcome | ms | Tokens | Status |
|---|---:|---|---:|---:|---|
| kitchen tap is leaking | 200 | get_service_options / Possible service option | 519 | 261 | Pass |
| Cockroaches in my kitchen | 200 | get_service_options / Possible service option | 520 | 257 | Pass |
| I'd like a women's spa massage | 200 | get_service_options / Possible service option | 330 | 273 | Pass |
| Can someone install a wall shelf? | 503 | No valid response; carpenter, installation + service_request signals | 616 | Unknown | Execution error |
| There is damp wall seepage | — | Not executed | — | — | Pending |
| I want wall panels | — | Not executed | — | — | Pending |

All three successful responses used mode groq and returned zero evidence references. Successful-turn total 791 tokens; mean latency 456.33 ms. Initial run 3 pass, 1 execution error, 2 not executed. Failure cause is unconfirmed because upstream diagnostic was not captured. Suite stopped without retry. Do not pool incomplete run as 6/6 or claim a semantic failure based on HTTP status alone. A test-only resume switch permits one separately authorised run of the remaining three cases after checking free-tier allowance; original error remains in evidence. Main protected, no product changes or deployment.


### Targeted live correction run — resumed cases, 13 December 2026 IST

User-supplied local PowerShell screenshot shows HUB_LIVE_ENABLED=1, HUB_VERIFY_LIVE=1, HUB_VERIFY_DISCOVERY=1 and HUB_DISCOVERY_RESUME=1, followed by PASS 3 live discovery scenarios. Application source unchanged from 3eb9b60; test-only resume added at 07f298c. All three cases returned HTTP 200, mode groq, model openai/gpt-oss-20b, prompt continuity-v2, tool get_service_options, outcome Possible service option, evidenceCount 0.

| Case | HTTP | ms | Tokens | Result |
|---|---:|---:|---:|---|
| Can someone install a wall shelf? | 200 | 355 | 277 | Pass on retry |
| There is damp wall seepage | 200 | 486 | 276 | Pass |
| I want wall panels | 200 | 557 | 261 | Pass |

Resume: 3/3 passed, 814 reported tokens, mean successful latency 466 ms. Across the initial and resumed targeted batches, 6/6 distinct synthetic scenarios eventually passed, with 6 successful responses in 7 live-path attempts (one original HTTP 503, unknown cause and unknown token use). Successful-turn total 1,605 tokens; mean 461.17 ms. The original failure is retained and was not a confirmed semantic error. No product correction was made between attempts.

Cumulative v1.1 evidence across application checkpoints: Evaluations A+B 12/12 successful live scenarios, targeted corrections 6/6 eventually successful, one deterministic safety bypass, one live-path execution error. 18 successful live responses out of 19 live-path attempts, 4,793 reported successful-turn tokens, mean successful browser-to-API latency 406.11 ms. These are small bounded synthetic test runs across checkpoints, not a single latest-build benchmark or unrestricted semantic accuracy estimate. No retention uplift, independent usability, production latency or actual transactions established.

Remaining gates: confirm latest Python regression output, final manual mobile customer journey review, final F01–F20 reconciliation against actual observed behaviour, central acceptance, Render Free deployment and hosted evaluator smoke test. No further paid/provider testing or feature expansion needed unless a specific release defect requires it. Main protected.

## Intent correction — 13 December 2026 (IST)
User-reported manual live defect: “fan needs cleaning” received electrical clarification. Root cause verified from frontend category extraction and the backend's fixed category/tool scope. Direct JavaScript comparison against the previous commit: 21/34 category-and-required-signal assertions passed; first correction 32/34, with a lost Filter warranty follow-up and a missed repaired inflection. The next correction yielded 36/36 expected category mappings on the new browser fixture prompts (direct function execution, not browser/HTTP/live). Final changes add explicit bounded object labels for unsupported cleaning/repair, mixed-task and resolved-vs-request priority and 42-turn browser coverage. New provider prompt continuity-v3; old v2 live evidence remains separate. No new SKU, real service demand or unrestricted text sent to Groq. Latest backend/full browser and actual live provider execution remain to be verified.


### Final isolated intent correction verification

Checkpoint 56b3be4. Actual execution of the committed frontend interpreter with stubbed browser globals and synthetic conversation state: 44/44 expected category mappings. The 42-case suite at bac1676 passed category mapping, but additional probes identified "AC is no longer cooling" incorrectly producing resolved and a mixed fan/whole-home cleaning request losing scope. Both corrected and added to the expanded suite. Separate warranty component follow-up "Filter" retained washer/noise/recurrence and component filter.

Actual Python isolated execution: copied the exact allowed_tools function (1554 characters, FNV-1a 496e90f6) and non-warranty decide response body (8641 characters, FNV-1a c142dd25) from the committed source; verified matching lengths/checksums, used catalogue titles/scopes from the existing reference catalogue and fed the actual observed frontend payloads. 43/43 non-hazard cases matched singleton allowed tool, expected outcome, relevant response substring and empty evidence; one hazard turn excluded from these extracted functions because the bypass is in advise. The hazard signal itself passed frontend routing. The additional warranty follow-up selected check_warranty_conditions, not a completed warranty assessment. No HTTP/browser, actual Groq calls, full Python suite or current model quality benchmark performed in this isolated environment. Direct clone failed with DNS resolution error. New full browser/HTTP and mock-provider unit tests are committed for local execution; live cases grouped into batches of at most six provider calls, with no automatic repeated retries. Prior live v2 evidence is not counted as v3 live verification. No catalogue additions, UI redesign, paid calls or real transactions.

### Additional paraphrase audit

At bd1ae85, direct interpreter execution rechecked 44/44 category assertions. Exploratory paraphrases exposed passive cleaning requests ("get my ceiling fan cleaned"), dusty-object requests, resolved odour, squeaking and tap replacement intent gaps. The additional correction extends action inflections and prevents an area-cleaning keyword plus a nested fixture from becoming a false multi-task request. The expanded fixture contains 56 turns; actual direct execution passed 56/56 category assertions and all 12 new required-signal assertions. These are isolated JavaScript checks with stub globals, not browser, Python or live Groq execution. Existing fixed scopes and safety/provider whitelist unchanged. The ten live batches are still unexecuted at this checkpoint; earlier v2 evidence remains separate.

## Conversational continuity correction
Manual finding: curtain-track legacy conversation hid the composer after the recommendation, and the server rejected later turns with HTTP 409. Reopened composer and expiring session, retained original request and accepted clarification details for later scope questions, and distinguished explicit requirement changes. The main continuity flow now carries bounded context after recommendations, including scope/price questions, cleaning alternatives, recurrence and warranty follow-up. Direct interpreter execution at 59f9fc4 passed the existing 56 category assertions plus 15 new category/required-signal checks. Browser, HTTP and live provider results are not claimed by those direct checks. Dedicated conversation regression and backend tests added; legacy paths are explicitly offline even when live continuity is enabled. No catalogue expansion or unrestricted transcript sent to Groq.

### Executed continuity checks

At bfa1627, isolated Python execution of the exact AdvisorMock source, workflow model/session subset, original catalogue and prompts (matched lengths and FNV-1a checksums) passed 12 actual offline turns and a separate expired-session HTTPException 410 check. The test stubbed the unused provider interface and prohibited external provider invocation. Confirmed: plaster/no-hardware detail survives later hardware and quote questions; wall-mounting correction retained; cleaning alternative remains unsupported on the next scope question; known details are not re-asked; a hazard boundary persists across further turns. No full application HTTP execution implied.

Direct execution of the actual frontend legacy transmit function with stub browser nodes, timers and mocked transport passed nine control-flow assertions across eight simulated requests: clarification/recommendation/boundary composer visibility, continued session, retained prior transcript, expired session recovery, error visibility and retry with original session. An initial harness lacked browser timer/controller facilities; rerun supplied those stubs and passed. This does not verify actual browser layout, pointer reachability, full integration or live model execution. Dedicated browser suite is committed but pending local execution. GitHub cloning from the execution environment failed due to DNS resolution; no live calls performed in this correction.

### Release blocker: reported hosted dirty-fan failure
Source comparison on 13 Dec: main 5d39a52 retained the generic appliance clarification from continuity-v2; development fa370e1 contained later intent/continuity work. Main has two additional submission-document-only commits. The exact running Render SHA could not be obtained from its public health endpoint in this environment. Development baseline direct probes found dirty/filthy objects, stains, bathroom odor, historic repair and negation misroutes. First correction passed 56 existing categories and 23/24 new category/signal checks; compound dirty fan plus whole-flat deep clean failed. Added reverse-word-order whole-home request detection and expanded context/safety checks. Final direct interpreter execution: 56/56 existing category checks and 28/28 additional category-and-required-signal checks, using the actual source with stub browser globals. Curtain input is intentionally routed separately by the legacy offline path; its parser result alone does not verify the full conversation. New browser cases and mocked-provider tests are committed, not yet executed. Continuity-v4 sends only bounded enum values; no raw text or new provider data fields. Actual live calls and full regression remain pending. No merge or deployment performed.

Final refinement: explicit decline of cleaning overrides a soil descriptor; a bathroom-odour clarification answered 'Not sure' yields a bounded scope limitation instead of resetting the enquiry. The committed discovery fixture now has 85 turns. All 85 category assertions passed in direct JS execution; the new decline, uncertainty and repair signals also passed. Full backend/browser and live Groq remain unexecuted. Curtain installation remains a separate explicitly offline workflow. No deployment or merge performed.

### Local regression rate-limit observation
User-provided PowerShell screenshot shows continuity-v3 offline responses and HTTP 429 on the 51st request (AC-filter cleaning); the bounded category and signals are correct but no decision response was returned. The application HTTP budget is 50 requests per rolling minute, independent of Groq. Updated discovery harness to pause 61 seconds after each 45 offline submissions and fail fast on a successful response from a stale prompt version. Existing application and provider limits remain unchanged. Latest full browser and live verification still pending.

### Catalogue correction
Official Delhi NCR listing audit found specific services absent from the original 15-entry snapshot. Expanded to 32 entries with supported tasks, exclusions, source type and URL. Matching uses local bounded intent and per-service task/object criteria; recommendations are grounded in the selected reference and carry a server-derived service ID to the existing demonstration flow. Existing service IDs and history remain intact; new services use separate IDs so unrelated history is never automatically attached. Direct source tests only; full regression/live verification pending. No main merge or deployment.

Direct source audit initially found false cleaning due to the noun "washing machine", selection of a regular-fan repair from context alone, and an incorrect singular couch pattern. Corrected all three and reran 103 category assertions with no failures. Added source-specific tests and server-returned service ID assertions; no runtime browser/live execution claimed.

Final isolated checks at 91fd028: all 25 default discovery category assertions passed in addition to 103 intent categories; five multi-turn parser sequences inspected for fan repair→cleaning→repair, scope follow-up, saved history, haircut clarification and washer recurrence. New listing/preview assertions and category allowlist reconciliation added. Container execution unavailable; full Python/browser and live Groq remain release blockers.

User live screenshot: 'bedroom is dirty' was correctly interpreted as cleaning but rejected because the local snapshot omitted Partial home cleaning. Verified official Delhi NCR listing https://www.urbancompany.com/delhi-ncr-professional-home-cleaning/ (13 Dec 2026), which allows choosing bedroom/living room/balcony etc. Added sourced option with minimum package and local availability caveats. Direct interpreter regression 109/109 category assertions; no actual live calls or browser tests executed for this checkpoint.


### Semantic architecture correction
Previous live continuity-v6 selected from JS-preclassified category/tools; successful calls did not establish semantic understanding. New semantic-v1 route accepts screened service descriptions and bounded context; model independently selects service/tool/work/intent/fit and a contextual question, with catalogue facts supplied. The server validates identifiers and scope consistency, retrieves only explicitly selected same-category records, computes warranty outcomes, and constructs authoritative fact-based guidance. No raw records, preferences, credentials or identifiers in model prompt. Offline route remains deterministic and transparently labelled. New holdout comparison and mocked-provider tests committed; actual model responses and comparative value are not yet demonstrated. No deployment or merge.

Semantic refinement adds explicit first-use consent, compact catalogue context, model-generated next-step wording restricted to neutral confirmation, exact customer-focus validation, explicit scope exclusion checks and estimated token-window admission. Structured-output schema remains independently selectable; no preselected JavaScript service ID. Groq official documentation confirms GPT-OSS 20B strict structured outputs and publishes an 8K TPM free-plan limit (account limits may vary). Holdout runner paces requests. These are implementation and source checks; no actual provider outputs have been observed for semantic-v1.

Executed isolated JavaScript source checks at 23cc575: mocked semantic dispatch passed five assertions (consent before transfer; no preselected category; context retained; model category allowed to change; returned service rendered). The mock is not a model evaluation. Direct offline parser probes across the initial 18 holdout turns found unclear outcomes for four indirect cleaning/plumbing requests, wrong kitchen-cleaning category for an extractor request, and failure to recognise 'socket is smoking' as a hazard. Strengthened deterministic safety patterns in both paths; added selected-history batch and full screened prompt capture. Actual live comparisons, full Python and browser regression still pending.

Final hardening: explicit consent required server-side; immediate hazards bypass model dispatch and consent; component validation checks current or same-category prior explicit mentions, rejects negation and ambiguity. Executed latest direct offline interpreter suite: 109/109 category assertions passed; three new hazard phrases emitted hazard signals. These checks are not live semantic results. Full regression and comparative provider evidence remain outstanding.
