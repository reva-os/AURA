#!/usr/bin/env python3
"""Test whether an OpenAI API key is valid AND can actually run inference.

models.list() only proves the key authenticates — it succeeds even with
$0 balance. This script also fires a minimal chat completion, which is
what actually requires active credits/billing.
"""

import os
import sys

import openai
from openai import OpenAI


def describe_error(e: openai.APIStatusError) -> str:
    code = getattr(getattr(e, "body", None), "get", lambda *_: None)("code") if isinstance(getattr(e, "body", None), dict) else None
    code = code or getattr(e, "code", None)
    if code == "insufficient_quota":
        return "No active credits / billing not set up on this key's account."
    if code == "rate_limit_exceeded":
        return "Rate limit hit (key is valid and has credits, just too many requests right now)."
    if code == "model_not_found":
        return "Key is valid but doesn't have access to the requested model."
    return f"{e}"


def main() -> int:
    api_key = os.environ.get("OPENAI_API_KEY")
    if not api_key:
        print("Error: Set the OPENAI_API_KEY environment variable first, e.g.")
        print('  export OPENAI_API_KEY="sk-..."')
        return 1

    client = OpenAI(api_key=api_key)

    # Step 1: key validity (free, no credits required)
    try:
        client.models.list()
        print("Step 1/2: Key is authenticated.")
    except openai.AuthenticationError:
        print("Error: The API key is invalid.")
        return 1
    except openai.APIConnectionError:
        print("Error: Could not reach the OpenAI API (network issue).")
        return 1

    # Step 2: actually run inference (requires active credits)
    try:
        client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[{"role": "user", "content": "ping"}],
            max_tokens=1,
        )
        print("Step 2/2: Success — key can call the API and has usable credits.")
        return 0
    except openai.RateLimitError as e:
        print(f"Step 2/2 failed: {describe_error(e)}")
        return 1
    except openai.PermissionDeniedError as e:
        print(f"Step 2/2 failed: Permission denied — {e}")
        return 1
    except openai.APIStatusError as e:
        print(f"Step 2/2 failed: {describe_error(e)}")
        return 1


if __name__ == "__main__":
    sys.exit(main())
