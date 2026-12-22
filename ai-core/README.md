# StudyMeld AI — self-hosted inference foundation

This service is the first step toward running StudyMeld's own AI model. It serves a locally hosted GGUF model through an OpenAI-compatible chat-completions endpoint. StudyMeld's existing Node API already supports a custom OpenAI-compatible endpoint through server-side configuration, so the browser never receives the model-service key.

## What this does — and does not do

- Runs model weights from a file mounted on the AI server.
- Exposes `POST /v1/chat/completions` and `GET /health`.
- Protects inference with a server-to-server bearer key.
- Does not call Gemini, OpenAI, or another model provider.
- Does not include model weights, training data, or a pretrained model.
- Is not a trained StudyMeld foundation model yet. Fine-tuning and evaluation are separate later stages.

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

## Connect it to StudyMeld

Configure the existing Node backend (Render) with:

- `CUSTOM_MODEL_URL=https://YOUR-PRIVATE-AI-HOST/v1/chat/completions`
- `CUSTOM_MODEL_NAME=studymeld-local`
- `CUSTOM_MODEL_API_KEY` equal to the AI service's `MODEL_API_KEY`

The values belong in the hosting provider's secret environment settings, never in frontend JavaScript. Keep the AI service private where the host supports private networking. If it must be public, enforce HTTPS, keep the bearer key secret, add request limits and monitor abuse.

## Deployment reality

A small quantized model may run on a developer machine, but reliable multi-user production inference generally needs sufficient RAM/VRAM, persistent model storage, monitoring, rate limits and backups. The current free Node backend is not a suitable place to assume large-model inference capacity. Do not deploy the model service to a CPU-only free instance and call it production-ready without load and memory tests.

## Next engineering stages

1. Select a model whose exact version has a compatible license and test its Hindi/English/Class 6–12 quality.
2. Benchmark it on available hardware and choose quantization/context settings.
3. Add a reviewed StudyMeld tutoring dataset and evaluation set; keep student data out of training unless there is explicit, appropriate consent.
4. Fine-tune only after the base model passes quality, safety and privacy checks.
5. Add retrieval from verified board-specific content, citations/source tracking and a correction workflow.
6. Integrate with existing auth, quotas and dashboards; run authenticated end-to-end tests before production rollout.
