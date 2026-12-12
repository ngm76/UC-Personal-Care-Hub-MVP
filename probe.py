"""Operator-only, one-call synthetic provider check. No dependency from the web app."""
import argparse
import os

from contract import Reply
from providers import completion

PROMPT = 'Synthetic connectivity test. Return only this JSON object: {"signal":"pong"}'


def run(provider):
    model = os.getenv(provider.upper() + "_MODEL", "")
    output, result = completion(provider, model, PROMPT, 128)
    if provider == "groq":
        print("Model:", result.get("model", "unreported"))
        usage = result.get("usage") or {}
        for field in ("prompt_tokens", "completion_tokens", "total_tokens"):
            print(field, usage.get(field, "unreported"))
    return Reply.model_validate_json(output)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--provider", choices=["groq", "gemini"], default="groq")
    parser.add_argument("--approved-live", action="store_true")
    args = parser.parse_args()
    if not args.approved_live:
        print("Dry run. Fixed synthetic prompt:", PROMPT)
    else:
        try:
            reply = run(args.provider)
        except RuntimeError as exc:
            raise SystemExit(str(exc)) from None
        except Exception:
            raise SystemExit("Check failed. Verify configuration, connectivity and output schema.") from None
        print(args.provider, "live", reply.model_dump_json())
