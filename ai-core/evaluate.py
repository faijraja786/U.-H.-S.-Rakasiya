"""Run the original StudyMeld benchmark against a local OpenAI-compatible endpoint.

Example:
  STUDYMELD_AI_KEY=... python evaluate.py --base-url http://127.0.0.1:8000

Responses are written to a local JSONL file and are not uploaded or committed.
"""
import argparse
import json
import os
import time
import urllib.error
import urllib.request
from pathlib import Path


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--base-url", default=os.getenv("STUDYMELD_AI_URL", "http://127.0.0.1:8000"))
    parser.add_argument("--api-key", default=os.getenv("STUDYMELD_AI_KEY", ""))
    parser.add_argument("--model", default=os.getenv("STUDYMELD_AI_MODEL", "studymeld-local"))
    parser.add_argument("--benchmark", default="evaluation/benchmark.jsonl")
    parser.add_argument("--output", default="evaluation-results.jsonl")
    parser.add_argument("--max-tokens", type=int, default=700)
    args = parser.parse_args()

    if not args.api_key:
        parser.error("Set STUDYMELD_AI_KEY or pass --api-key.")
    benchmark_path = Path(args.benchmark)
    output_path = Path(args.output)
    endpoint = args.base_url.rstrip("/") + "/v1/chat/completions"

    prompts = [json.loads(line) for line in benchmark_path.read_text(encoding="utf-8").splitlines() if line.strip()]
    completed = 0
    with output_path.open("w", encoding="utf-8") as out:
        for item in prompts:
            payload = {
                "model": args.model,
                "messages": [
                    {"role": "system", "content": "You are StudyMeld, a safe and accurate school tutor. Answer at the student's level, follow the requested language, and admit uncertainty."},
                    {"role": "user", "content": item["prompt"]},
                ],
                "temperature": 0.2,
                "max_tokens": args.max_tokens,
            }
            request = urllib.request.Request(
                endpoint,
                data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
                headers={"Content-Type": "application/json", "Authorization": "Bearer " + args.api_key},
                method="POST",
            )
            started = time.perf_counter()
            record = {"id": item.get("id"), "language": item.get("language"), "grade": item.get("grade")}
            try:
                with urllib.request.urlopen(request, timeout=180) as response:
                    result = json.loads(response.read().decode("utf-8"))
                choices = result.get("choices") or []
                answer = choices[0].get("message", {}).get("content", "") if choices else ""
                if not isinstance(answer, str) or not answer.strip():
                    raise ValueError("Endpoint returned an empty assistant response.")
                record.update({"ok": True, "latency_seconds": round(time.perf_counter() - started, 2), "answer": answer})
                completed += 1
                print(f"[OK] {item.get('id')} ({record['latency_seconds']}s)")
            except (urllib.error.URLError, TimeoutError, ValueError, json.JSONDecodeError) as exc:
                record.update({"ok": False, "error": str(exc)[:500]})
                print(f"[FAIL] {item.get('id')}: {record['error']}")
            out.write(json.dumps(record, ensure_ascii=False) + "\n")
            out.flush()

    print(f"Finished: {completed}/{len(prompts)} responses. Results: {output_path}")


if __name__ == "__main__":
    main()
