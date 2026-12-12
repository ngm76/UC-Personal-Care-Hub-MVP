# UC MVP foundation

UC Care Assistant combines the Service Advisor and Personalised Care Centre, an independent academic prototype using synthetic requests. Start in this directory with Python 3.12 and PowerShell.

```powershell
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
.\.venv\Scripts\python -m uvicorn app:app --host 127.0.0.1 --port 8000 --workers 1 --limit-concurrency 32
```

Open http://127.0.0.1:8000. Enter a fictional requirement on Home and press the arrow, or select Repairs, Cleaning or Installation to open an editable example in Ask AI. Answer the advisor using a suggested reply or your own message. Read the recommendation, expand its evidence, copy your requirement summary and leave feedback. Start over clears the conversation. Choose My Care to open the integrated Service Passport. The original connectivity test remains at /check.html.

Catalogue evidence lives in `advisor_catalogue.json`. The curtain listing title comes from the project brief. The appliance and cleaning entries are explicitly fictional examples. None verifies live UC coverage or availability. `Workflow.requirement_context(session)` returns the current structured requirement for future integration; it creates no service record.

The public request handler always uses the deterministic mock. A random session token stays in page memory. The single worker keeps at most 128 sessions, enforces a 15-minute idle expiry on access, and discards expired entries on subsequent workflow requests. Restarting clears all sessions. Feedback lives only in its session. Workflow endpoints share 60 attempts per minute. Use fictional requests only.

Edit branding, navigation and examples in `frontend/workspace-config.js`. Edit the shared provider instruction and P02 mock text in `prompts.json`. Local hazard and instruction checks are illustrative. A future live customer workflow needs separate safety evaluation and model selection.

## Personalised Care Centre

In My Care, open a service report. Generate a structured mock draft from fictional notes, review or edit it, enter a care profile and service date, then confirm and save. Viewing without saving discards the draft. Add external visits or preferences independently. Select visits on a profile timeline before generating a history summary or asking a question. Review the selectable brief before copying it.

Only saved profile records and preferences persist in this browser at this origin under `uc-care-passport-v2`. Anyone sharing that browser profile can access those records. Use fictional data for testing. Draft notes, AI outputs and credentials are excluded from storage. Edit or remove individual visits, export the saved data, or use **Delete all local data**. Browser storage can be unavailable or cleared. A failed write displays an error and keeps the last successful saved state.

The original proof-of-concept screen templates are adapted in `frontend/passport.html` and `frontend/passport-ui.js`. The Tailwind 3 stylesheet is precompiled locally; no runtime CDN is needed. All four web operations use offline mocks. The provider adapters can be exercised with fake transports; using a real provider requires separate bounded authorisation. No switching or automatic retries are exposed by the UI.

## Verification

With the virtual environment active, run `python -m unittest discover -v` and `node verify.mjs` from this directory. The browser test uses Edge, Node 22+ and loopback ports 18765 and 19385. Both suites run offline.

## Synthetic provider probe

Run `python probe.py` to preview the fixed prompt offline. The expected JSON is `{"signal":"pong"}`. For a separately approved free-tier check, set GROQ_API_KEY and GROQ_MODEL in the operator process environment using a trusted secret manager. Run `python probe.py --provider groq --approved-live` once. Select Gemini only after separate approval, using GEMINI_API_KEY, GEMINI_MODEL and `--provider gemini`. Confirm the model, free entitlement and disabled billing before approval. Each invocation sends one fixed prompt, caps output at 128 tokens and validates the result. Errors end the attempt. The customer routes remain mock-only and need no keys.

## Deployment configuration

The single-service Render blueprint serves both the mobile frontend and FastAPI on the same origin. It selects the free plan, one worker, manual deployment and mock defaults. Verify account entitlement before any approved deployment. For a separate GitHub Pages frontend, set FRONTEND_ORIGIN to the exact approved frontend origin and run the existing manual Pages workflow.

## Synthetic tool execution

POST JSON to `/api/evaluate` with `{"fixture":"count-example","mode":"mock"}` or use `uppercase-example`. Results include the mode, validated tool and locally computed result. The fixtures accept no customer text.

For a separately approved free-tier run, start one worker with server-side `MVP_LIVE_ENABLED=1`, `GROQ_API_KEY`, an explicitly approved `GROQ_MODEL`, and a random `MVP_OPERATOR_TOKEN` of at least 32 characters. From an operator HTTP client, send the same fixture with `mode` set to `groq` and the operator token as a Bearer credential. Keep both secrets outside the browser, repository and logs. On Render use service environment secrets. This route allows one upstream attempt per process lifetime, including failures, with a fixed short prompt, a 128-token output cap and an 18-second application deadline. Restarting the worker resets its allowance. This is an operator evaluation limit, not an account spending cap.

Errors identify the failure in `detail.state`; `detail.fallback` indicates that the operator can submit the fixture separately in mock mode. There is no automatic retry or provider switch.

For GPT-OSS 20B, the evaluator uses Groq strict JSON Schema and low reasoning effort. The model selects a local tool and copies its argument; the server checks both against the fixture before execution. The guarded HTTP endpoint returned `count_words` and `3` for the synthetic word-count case in 589 ms (178 input and 40 completion tokens). This verifies the operator path only.

Provider rejections on this route include `detail.upstream`: the HTTP status and allowlisted code, type and parameter. Unknown fields and free-text error messages are discarded.

For an approved Render deployment, connect this repository at the selected checkpoint, use the root `render.yaml`, and confirm the Free plan before provisioning. Keep the default mock mode for public review. Check `/api/health` for `ready` and `mock`, then open `/` on the same HTTPS origin. Live operator checks require separately configured server secrets and an approved budget.
