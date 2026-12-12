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
