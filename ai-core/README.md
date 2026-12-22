# StudyMeld AI — self-hosted inference foundation

This service is the first step toward running StudyMeld's own AI model. It serves a locally hosted GGUF model through an OpenAI-compatible chat-completions endpoint. StudyMeld's existing Node API supports a custom OpenAI-compatible endpoint through server-side configuration, so the browser never receives the model-service key.

## What this does — and does not do

- Runs model weights from a file mounted on the AI server.
- Exposes `POST /v1/chat/completions` and `GET /health`.
- Protects inference with a server-to-server bearer key.
- Does not call Gemini, OpenAI, or another model provider.
- Does not include model weights, training data, or a pretrained model.
- Is not a newly trained StudyMeld foundation model yet. Fine-tuning and evaluation are later stages.

## First model candidate (not yet production-approved)

The first candidate to benchmark is **Qwen3-1.7B GGUF, Q4_K_M**:

- The published GGUF file is about **1.28 GB**.
- The Qwen3 family advertises multilingual support, including 100+ languages.
- The upstream Qwen3 model card identifies Apache-2.0 licensing; verify the exact source repository's LICENSE and notices again before redistribution or commercial deployment.
- This is a practical *initial benchmark candidate*, not a claim that it will meet StudyMeld's educational quality target.
- A 4B model is a later quality candidate for a server with more memory; do not assume it will run well on an 8 GB development PC.

Sources:
- https://huggingface.co/ggml-org/Qwen3-1.7B-GGUF
- https://huggingface.co/Qwen/Qwen3-4B-GGUF

No model has been downloaded, bundled, or deployed by this change. Model weights must stay out of Git.

## Required environment

| Variable | Purpose |
| --- | --- |
| `MODEL_PATH` | Absolute path to the licensed GGUF model file |
| `MODEL_API_KEY` | Long random secret shared only with the StudyMeld Node backend |
| `MODEL_NAME` | Public model label returned by this service |
| `MODEL_CONTEXT_SIZE` | Context window; default 4096 |
| `MODEL_GPU_LAYERS` | Layers offloaded to a supported GPU; default 0 |
| `MAX_CONTEXT_CHARS` | Input character safety limit |
| `DEFAULT_MAX_TOKENS` | Default response limit |

Never commit model weights or real secrets to Git. Mount model weights from private persistent storage or a controlled model registry. Verify the exact model version's license and permitted use before downloading or deploying it.

## Local development

1. Create a Python 3.11 virtual environment.
2. Install `requirements.txt`. The `llama-cpp-python` package may compile native code; a compatible compiler is required.
3. Set `MODEL_PATH` to a local GGUF file and set a strong `MODEL_API_KEY`.
4. Start with `uvicorn app:app --host 127.0.0.1 --port 8000` from this directory.
5. Check `/health`, then send an authenticated OpenAI-compatible request to `/v1/chat/completions`.

## StudyMeld connection

Configure the existing Node backend (Render) with:

- `CUSTOM_MODEL_URL=https://YOUR-PRIVATE-AI-HOST/v1/chat/completions`
- `CUSTOM_MODEL_NAME=studymeld-local`
- `CUSTOM_MODEL_API_KEY` equal to the AI service's `MODEL_API_KEY`

The values belong in the hosting provider's secret environment settings, never in frontend JavaScript. Keep the AI service private where the host supports private networking. If it must be public, enforce HTTPS, keep the bearer key secret, add request limits and monitor abuse.

## Deployment reality

Reliable multi-user inference generally needs sufficient RAM/VRAM, persistent model storage, monitoring, rate limits and backups. The existing free Node backend is not a suitable place to assume large-model inference capacity. Do not deploy a CPU-only free instance and call it production-ready without load and memory tests. Production hosting may have an ongoing cost.

## Evaluation before training

Run the original, non-copyrighted benchmark prompts in `evaluation/benchmark.jsonl` against each candidate model. Score each response for:
- factual correctness and age-appropriate explanation;
- Hindi/Hinglish clarity and English clarity;
- correct Class 6–12 level and board context;
- admitting uncertainty instead of inventing facts;
- following the user's requested language and format;
- safe handling of health, privacy and other sensitive questions.

Keep a human-reviewed answer key separate from the model. Do not train on private student chats by default. Use explicit, appropriate consent and privacy review before any data is considered for training.

## Next engineering stages

1. Benchmark Qwen3-1.7B Q4_K_M on the actual development machine and compare quality with a larger server candidate.
2. Verify exact model license, provenance and file hash before hosting.
3. Select hosting based on measured RAM/VRAM, throughput, concurrency and budget.
4. Build a reviewed StudyMeld tutoring dataset and evaluation suite.
5. Fine-tune only after the base model passes quality, safety and privacy checks.
6. Add retrieval from verified board-specific content, citations/source tracking and a correction workflow.
7. Integrate with existing auth, quotas and dashboards; run authenticated end-to-end tests before production rollout.
