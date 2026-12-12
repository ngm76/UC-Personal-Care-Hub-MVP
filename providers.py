"""Single-request JSON transports. Credentials are read on the server."""
import http.client
import json
import os
import re


class ProviderHTTPError(RuntimeError):
    def __init__(self, status, body=b""):
        self.status = status
        self.diagnostic = {"status": status, "code": "unknown", "type": "unknown", "param": "unknown"}
        try:
            parsed = json.loads(body) if body and len(body) <= 4096 else None
        except (ValueError, RecursionError):
            parsed = None
        error = parsed.get("error") if isinstance(parsed, dict) else None
        if isinstance(error, dict):
            allowed = {
                "code": ("json_validate_failed", "tool_use_failed", "context_length_exceeded",
                         "invalid_api_key", "model_not_found", "model_decommissioned",
                         "unsupported_value", "invalid_value", "rate_limit_exceeded", "invalid_request_error"),
                "type": ("invalid_request_error", "authentication_error", "rate_limit_error", "server_error"),
                "param": ("model", "messages", "response_format", "reasoning_effort", "max_completion_tokens", "tools"),
            }
            for key, choices in allowed.items():
                if error.get(key) in choices:
                    self.diagnostic[key] = error[key]
        super().__init__(f"Provider returned HTTP {status}.")


def completion(provider, model, prompt, output_limit, *, schema=None):
    prefix = provider.upper()
    key = os.getenv(prefix + "_API_KEY", "").strip()
    if not key or not re.fullmatch(r"[A-Za-z0-9._/-]{1,100}", model) or ".." in model:
        raise ValueError("Set the approved model and its server-side key.")
    if provider == "groq":
        host, path = "api.groq.com", "/openai/v1/chat/completions"
        headers = {"Authorization": "Bearer " + key}
        data = {"model": model, "messages": [{"role": "user", "content": prompt}],
                "response_format": {"type": "json_object"}, "max_completion_tokens": output_limit}
        if schema is not None:
            data["response_format"] = {"type": "json_schema", "json_schema": {
                "name": "tool_selection", "strict": True, "schema": schema}}
            data["reasoning_effort"] = "low"
    elif provider == "gemini" and re.fullmatch(r"[A-Za-z0-9._-]+", model):
        host = "generativelanguage.googleapis.com"
        path = f"/v1beta/models/{model}:generateContent"
        headers = {"x-goog-api-key": key}
        data = {"contents": [{"parts": [{"text": prompt}]}],
                "generationConfig": {"responseMimeType": "application/json", "maxOutputTokens": output_limit}}
    else:
        raise ValueError("Unsupported provider or model.")
    headers["Content-Type"] = "application/json"
    connection = http.client.HTTPSConnection(host, timeout=15)
    try:
        connection.request("POST", path, body=json.dumps(data), headers=headers)
        response = connection.getresponse()
        if response.status != 200:
            raise ProviderHTTPError(response.status, response.read(4096))
        raw = response.read(16385)
        if len(raw) > 16384:
            raise RuntimeError("Response exceeded limit.")
        result = json.loads(raw)
        if provider == "groq":
            output = result["choices"][0]["message"]["content"]
        else:
            output = result["candidates"][0]["content"]["parts"][0]["text"]
        return output, result
    except (KeyError, IndexError, TypeError) as exc:
        raise ValueError("Invalid provider envelope.") from exc
    except http.client.HTTPException as exc:
        raise RuntimeError("Provider connection failed.") from exc
    finally:
        connection.close()
