# MVP-P01 technical foundation

Accepted by the product owner on 11 December 2026. Local setup and launch instructions are in [README.md](README.md).

| Completed check | Recorded result |
|---|---|
| Local frontend to FastAPI | Passed. Selecting **Run connection check** sent the synthetic fixture and displayed “Connected. Mock backend replied with pong.” The product owner also confirmed the result in their browser. |
| Live Groq connectivity | Passed on the Free plan with one synthetic request, zero retries and no connectivity errors. Groq returned model ID `openai/gpt-oss-20b` (GPT-OSS 20B). The response `{"signal":"pong"}` passed Pydantic validation. |
| Token budget | Groq reported 110 input and 92 output tokens, totalling 202 against the 500-token limit. |

GPT-OSS 20B is the model tested for connectivity. Final model selection depends on the selected customer task.

Development is paused until the product owner finalises the target customer segment, validated problem and MVP requirements. Further API calls, feature development and public deployment are outside this checkpoint.