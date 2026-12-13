# UC Personal Care Hub

A mobile-first, independent educational prototype for continuity across appliance services. The bounded service catalogue covers six families with 15 representative options. Live Groq execution is limited to typed intent flags and allowlisted tools; broader model performance is not established by offline tests. Reports, catalogue entries and warranty terms are illustrative. No UC account, booking, payment or notification service is connected.

## Run locally

From the repository root, with Python 3.12:

```powershell
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
.\.venv\Scripts\python -m uvicorn app:app --host 127.0.0.1 --port 8000 --workers 1 --limit-concurrency 32
```

Open http://127.0.0.1:8000. Offline mode requires no keys. To enable customer live inference, set `HUB_LIVE_ENABLED=1` and `GROQ_API_KEY` in the server environment before starting it. Keep credentials out of source, browser code and logs. Live output is labelled in the conversation. Failures show a retry action and never trigger an automatic provider switch.

## Evaluator walkthrough

1. On Home, open the completed washer report and choose **Confirm and save report**. The timeline preserves one record per saved demo visit.
2. Add an external service record, choosing the same appliance label; supply only non-sensitive facts. In My Care, set or clear a voluntary reminder, tentative visit or demo professional preference. In Profile, edit service preferences or export/delete local data.
3. In Ask AI, enter “My washing machine is making noise again after a recent repair.” Select the saved washing machine subject, then answer “Bearing” to compare the current component with the demo visit and its documented expiry.
4. Start over and enter “Install a new water purifier.” The catalogue result should use no washer history. A fresh browser or browser profile can exercise a separate household.

The customer controls browser-local records, which persist only at this origin. Anyone with access to the same browser profile can see them. No account, database or cross-device synchronisation. The server holds no continuity conversation or household record store. The provider receives enumerated issue signals and a matching-visit count; supporting work descriptions are displayed locally. Other legacy service examples explicitly use offline catalogue logic.

## Verification

```powershell
.\.venv\Scripts\python -B -m unittest discover -q
$env:PYTHON=(Resolve-Path .venv/Scripts/python.exe).Path
node verify.mjs
```

Browser verification uses Node 22+, Edge and loopback ports 18765 / 19385. For offline tests keep `HUB_LIVE_ENABLED=0`. A separately approved live browser assessment uses both `HUB_LIVE_ENABLED=1` and `HUB_VERIFY_LIVE=1` and a server-side key; it runs a bounded four-turn journey. Optional `CARE_SCREENSHOTS` selects the capture directory. See [P04 evidence](P04-evidence.md).

## Render Free

Connect a GitHub repository containing this checkpoint to Render. Select **New → Blueprint**, this repository and `main`. Review the single Free web service and enter `GROQ_API_KEY` as a server secret. Confirm free account entitlement before provisioning. The blueprint pins Python 3.12.10, installs the pinned requirements, starts one Uvicorn worker on `$PORT`, and serves the frontend and API from one origin. Auto-deploy is off. After deployment check `/api/health`, load `/` in a fresh mobile browser and complete the above live journey. With live care configured, health includes `continuity: groq`; the customer response’s mode shows which path actually ran.

The continuity route caps all requests at 50/minute and live requests at 6/minute, 60 per rolling day per process, two concurrent calls, 128 output tokens per call and an 18-second deadline. These in-memory limits reset on restart and are not a billing cap. Free-tier exhaustion must be handled without a paid fallback. Public evaluators use the service’s credential; they do not enter API keys.

The separate P03 operator endpoint `/api/evaluate` retains its one-attempt-per-worker guard, operator token and `MVP_LIVE_ENABLED` switch. It stays disabled on Render. The fixed synthetic probe in `probe.py` is independent of the public customer route. The original connectivity check remains at `/check.html`.

## Six-family live evaluation

Use a locally configured server-side Groq key and confirm free-tier access first. Set HUB_LIVE_ENABLED=1, HUB_VERIFY_LIVE=1 and HUB_VERIFY_FAMILIES=1 before running node verify.mjs. This separate synthetic run exercises six live turns and one deterministic hazard bypass. It does not execute the four-turn legacy live journey in the same process. Save the terminal output and screenshots locally; never share the API key. A successful bounded decision does not demonstrate unrestricted model language understanding: the browser extracts signals and the backend constrains tool selection.

## Final discovery regression

With offline flags, set HUB_VERIFY_DISCOVERY=1 and run node verify.mjs for the separate 20-case discovery suite (15 catalogue options and five boundaries). With HUB_LIVE_ENABLED=1 and HUB_VERIFY_LIVE=1, the same switch runs six bounded live correction/subtype scenarios. Do not exceed free-tier quota; stop on provider unavailability. Reset HUB_VERIFY_DISCOVERY=0 for the full regression suite. External draft text is copied locally, not sent to an AI provider. The Ask about all/latest visits action explicitly selects up to eight visits, and the customer can remove context or decline history selection.

## Consumer visual release review

Offline node verify.mjs now captures the integrated visual journey at widths 360, 390, 440 and desktop (when CARE_SCREENSHOTS points to a directory), and reports any visible control shorter than 44px for review. Captures are evidence for manual review, not automated visual acceptance. Native browser destructive confirmations remain in use and are tested for both cancellation and confirmation. No provider quota is needed.

For final local review: keep HUB_LIVE_ENABLED, HUB_VERIFY_LIVE, HUB_VERIFY_DISCOVERY and HUB_DISCOVERY_RESUME at 0. Set CARE_SCREENSHOTS to a new folder (e.g. verification-screenshots/ui-final), run the full Python and browser suites, then review the visual-*.png captures. The four-width sweep captures the fourteen requested surfaces, plus edit, export and confirmed demo states. Browser-native confirmation prompts are functional checks rather than PNG captures. No actual device or independent customer usability is claimed by this automation.

The final visual pass also adds labelled external record fields, conditionally hides appliance-only component controls for other care types, and captures the bottom of the external form, history assistant action and populated Home. Existing optional field data and provider scope remain unchanged.

## Final functional connections

For a separate offline run, set HUB_VERIFY_CARE_CONNECTIONS=1, HUB_LIVE_ENABLED=0, HUB_VERIFY_LIVE=0, then run node verify.mjs. Reset HUB_VERIFY_CARE_CONNECTIONS=0 for the full suite. The same integrated fixture is included in full offline verification. It exercises a shelf service recommendation, booking, fictional report, voluntary save and care guidance, customer dates, optional preferences, preferred professional, same-item repeat demo, explicit history and unconfirmed recovery, clear plan and category isolation. No live model calls, production metric events or real bookings are created.

## Final usability verification

The full offline browser regression now exercises compact history and menus, readable unique care-item names, rename without changing record identity, past-date rejection, preference carry-forward and professional opt-in across mobile widths. The separate discovery suite covers 25 offline scenarios. Set `HUB_VERIFY_DISCOVERY=1` and `HUB_DISCOVERY_FAN_ONLY=1` to run four fan requests plus a deterministic hazard test; only the four non-hazard turns can call Groq if live flags are enabled. Stop on provider failure and do not repeat accepted calls or exceed free-tier allowance. Reset both flags to `0` for the full suite. Actual screenshots require manual review; generated fixture reports are fictional.

## Intent understanding regression (continuity-v3)
Run the dedicated synthetic request/response suite in offline mode with `HUB_VERIFY_DISCOVERY=1`, `HUB_DISCOVERY_INTENT_ONLY=1`, `HUB_LIVE_ENABLED=0`, `HUB_VERIFY_LIVE=0`. This runs 56 turns in ten groups, including context, cross-category switching and unsupported/no-booking outcomes. The previous 25-case discovery suite remains available with INTENT_ONLY=0. Live mode uses `HUB_LIVE_ENABLED=1`, `HUB_VERIFY_LIVE=1` and `HUB_DISCOVERY_INTENT_BATCH=1` through `10` (one group per execution, at most six provider calls per group). Verify free-tier quota first; do not repeatedly retry failed requests. Safety bypass does not call Groq. Only enumerated object/action signals are transmitted, never the original customer sentence. Local classification is still bounded deterministic logic; live model selects a validated permitted tool, not a raw-text intent classifier.

## Conversation continuity regression

Set `HUB_VERIFY_CONVERSATION=1` with the live flags off, then run `node verify.mjs`. The dedicated suite checks the legacy offline curtain session after recommendations, scope limits, changes of requirement, supported assistant follow-ups, explicit warranty consent, recovery from errors and expired sessions, and composer reachability at 360, 390 and 440px. With both live flags enabled, it executes six bounded Groq continuity turns plus the offline curtain conversation; confirm free-tier quota before running. Reset HUB_VERIFY_CONVERSATION=0 for the standard full suite. Legacy `/api/turn` and `/api/care/assistant` remain offline-only; `/api/continuity` labels the actual execution mode. No raw transcript is sent to Groq.

## Release-blocker regression (continuity-v4)
Intent batches 11–15 cover soil/stain descriptors, negation, historical repair, bathroom-odor follow-ups, haircut scope and compound tasks. Run the offline intent-only suite first, then live batches individually if within free-tier limits (maximum six turns per batch; no automatic retries). Curtain installation remains explicitly offline and is tested in the conversation suite. Main must not be overwritten: it has two additional supporting-document commits.

The latest intent-only fixture has 85 cases (15 live batches). Batch 15 also checks cleaning declined and unresolved bathroom-odour clarification. Actual live verification must be executed with a configured server-side key; direct parser checks are not a live benchmark.

Offline discovery verification submits at most 45 scenarios per batch and pauses 61 seconds before continuing the same browser session. This respects the unchanged server-side 50/minute limit. Successful responses must identify continuity-v4; a stale server fails explicitly. No automatic retries or additional live calls.

## Verified local catalogue snapshot
32 source-referenced entries across six existing families. Added distinct service IDs and task/object matching for common cleaning, appliance service, grooming and repair/installation requests. The snapshot is representative, not live UC inventory. No price, availability or warranty claim. The server returns the validated service ID for the card; raw text stays local. New visit fixtures retain unknowns. Full browser and live tests pending.

The expanded catalogue regression includes 103 intent turns (18 live batches). Batches 16–18 cover sourced service additions; execute separately under the existing free-tier budget. Direct parser checks passed 103/103 category assertions; browser, full Python and live provider checks remain pending.

For each matched new catalogue entry, the discovery browser suite additionally opens the exact server-approved service card and demonstration booking preview, checks its source URL and title, and closes without saving. No extra model calls. The older non-intent suite's 25 category assertions also passed in isolated JavaScript execution; five manually constructed conversation sequences retained the expected bounded categories/signals. These checks are not full browser or live results.

Room cleaning correction (continuity-v6): 33 entries, including the official Partial home cleaning listing. Single-room package minimum and exact scope remain unconfirmed. Intent batch 19 covers room cleaning, specific-object cleaning in a room, and whole-home distinction. All 109 category assertions passed direct execution; full HTTP/browser/live verification pending.


## Live semantic advisor (semantic-v1; pending live acceptance)
Live UI now dispatches to /api/semantic; /api/continuity remains deterministic offline. One structured Groq call per customer turn, with independently selectable tool and catalogue ID. The model receives screened service-only description, at most four preceding service-only customer turns, last tool/category/question and selected-history category/count, plus the 33 verified catalogue scopes. No saved record identifiers, dates, notes or preferences go to Groq. Deterministic validation checks service ID, declared work scope, tool/intent fit, selected-record scope and warranty conditions. Model-generated neutral questions are screened; authoritative catalogue and history facts are rendered locally. Screening is conservative, not guaranteed anonymisation; use fictional service-only inputs. No automatic retry or silent offline fallback.

Offline regression commands unchanged. For semantic comparison use HUB_LIVE_ENABLED=1, HUB_VERIFY_LIVE=1, HUB_SEMANTIC_EVIDENCE=1, HUB_SEMANTIC_BATCH=1 and node verify.mjs. Batches 1–3 have at most six calls each; review actual evidence before further calls. The test prints predeclared expected versus observed offline and semantic live tool/service, screened input (catalogue IDs only in log), structured output, selected catalogue facts, retrieved evidence and final response. Loopback-only evidence opt-in; never enable it in hosted production. Existing old bounded-provider unit tests are retained as historical contract tests, not semantic proof. All latest live/browser results pending.

Semantic-v1 refinement: first live use explicitly acknowledges Groq transfer; service descriptions are screened server-side, with no guarantee of detecting every personal detail. Provider output may include a verbatim customer focus and model-written neutral confirmation guidance, both checked before rendering; verified factual scope and warranty decisions remain server-owned. Full catalogue facts are compacted to reduce token use. A conservative estimated 7,800-token rolling-minute admission guard supplements the existing 6/minute and 60/day request caps; the provider's actual account quota is authoritative. The local holdout runner spaces calls 61 seconds apart and does not retry provider failures. Never enable evidence mode on Render.

Batch 4 tests explicitly selected fictional washer history, warranty, after-care and switching to an unrelated tap request. Set HUB_SEMANTIC_CASE=1 to run only the first independent scenario within a batch. Leave it unset for the full comparison. Evidence mode captures the full screened provider prompt, structured output, validated guidance, retrieved local facts and final response. Only use fictional inputs. Remove-history in the semantic flow detaches records without clearing the visible conversation. Safety now covers smoking/flames in both paths.

The live request requires affirmative consent in its server schema. Urgent hazard wording bypasses consent and external calls via local safety guidance. Warranty component validation rejects negated, conflicting or unconfirmed part references, even if the model selects a covered component. Latest direct offline parser recheck: 109/109 existing category assertions, plus smoking/flames/sparking hazard signals. Full browser/Python and live holdout execution pending.

## Composer UI verification
Set `HUB_VERIFY_COMPOSER=1`, `HUB_LIVE_ENABLED=0`, and `HUB_VERIFY_LIVE=0`, then run `node verify.mjs`. This targeted offline suite checks the single-border composer, disabled empty/processing send state, multiline expansion, focus, retry and post-recommendation accessibility at 360, 390 and 430px. Set `CARE_SCREENSHOTS` to capture screenshots for manual visual review. The semantic endpoint and catalogue are unchanged.

Unsupported-service cards can link to a fixed official UC external reference (refrigerator, geyser, microwave or TV repair when the request explicitly matches the scope); otherwise they offer general catalogue browsing. This is local navigation, not a new booking option or model-generated URL. Verified 13 Dec 2026. No changes to semantic AI, local booking catalogue, history or provider calls.

Service-specific official catalogue links are visible in supported AI recommendation cards, shared service detail sheets (including My Care plans), and demonstration booking previews. Twelve former generic references now point to the closest verified category page (including washing machine check-up and jet service). External navigation opens a separate tab, transfers no care records, and is not a simulated booking action. Existing service scope and exclusions remain unchanged. Browser verification pending.

## Optional care reminder
Service details and booking preview carry an opt-in draft (3/6/12 calendar months from today or custom date). Existing care items save the reminder only on demonstration confirmation; if no item is selected, it is saved only with a digital report to an explicitly chosen/new care item. Report save also offers an optional reminder independently. Existing reminders are not changed by an unchecked toggle. All paths use the existing single `appliances[id].reminder` date and `commit` storage transaction; Upcoming Care and My Care reuse the existing renderer. Plan care supports rescheduling and deleting the reminder independently of a tentative visit. No notification, recurring booking or recommended interval. Run offline targeted verification with `HUB_VERIFY_REMINDERS=1`, `HUB_LIVE_ENABLED=0`, `HUB_VERIFY_LIVE=0`, other targeted switches off, and `node verify.mjs`. Browser execution pending.

Executed isolated date/storage mutation checks: 10/10 passed (calendar month clamping, leap year, invalid interval/date, set, reschedule, deletion without clearing tentative plan, record preservation and missing care-item rejection). JavaScript syntax checks passed. Targeted browser suite additionally verifies opt-out leaves existing reminder intact. No actual notifications or recurring reservations.
