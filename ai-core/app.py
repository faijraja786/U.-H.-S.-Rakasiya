import hmac
import os
from functools import lru_cache
from typing import Literal

from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

APP_NAME = "StudyMeld AI"
MODEL_PATH = os.getenv("MODEL_PATH", "").strip()
MODEL_NAME = os.getenv("MODEL_NAME", "studymeld-local")
MODEL_API_KEY = os.getenv("MODEL_API_KEY", "").strip()
MAX_CONTEXT_CHARS = int(os.getenv("MAX_CONTEXT_CHARS", "12000"))
DEFAULT_MAX_TOKENS = int(os.getenv("DEFAULT_MAX_TOKENS", "1200"))
MAX_MAX_TOKENS = int(os.getenv("MAX_MAX_TOKENS", "2400"))

app = FastAPI(title=APP_NAME, version="0.1.0")


class Message(BaseModel):
    role: Literal["system", "user", "assistant"]
    content: str = Field(min_length=1, max_length=MAX_CONTEXT_CHARS)


class ChatRequest(BaseModel):
    model: str | None = None
    messages: list[Message] = Field(min_length=1, max_length=24)
    temperature: float = Field(default=0.25, ge=0, le=1.5)
    max_tokens: int = Field(default=DEFAULT_MAX_TOKENS, ge=64, le=MAX_MAX_TOKENS)
    response_format: dict | None = None


@lru_cache(maxsize=1)
def get_model():
    if not MODEL_PATH:
        raise RuntimeError("MODEL_PATH is not configured.")
    if not os.path.isfile(MODEL_PATH):
        raise RuntimeError("The configured model file does not exist.")
    from llama_cpp import Llama

    context_size = int(os.getenv("MODEL_CONTEXT_SIZE", "4096"))
    gpu_layers = int(os.getenv("MODEL_GPU_LAYERS", "0"))
    return Llama(
        model_path=MODEL_PATH,
        n_ctx=context_size,
        n_gpu_layers=gpu_layers,
        verbose=False,
    )


def require_service_key(authorization: str | None = Header(default=None)):
    if not MODEL_API_KEY:
        raise HTTPException(status_code=503, detail="AI service authentication is not configured.")
    supplied = (authorization or "").removeprefix("Bearer ").strip()
    if not supplied or not hmac.compare_digest(supplied, MODEL_API_KEY):
        raise HTTPException(status_code=401, detail="Unauthorized.")
    return True


@app.get("/health")
def health():
    configured = bool(MODEL_PATH and os.path.isfile(MODEL_PATH))
    return {
        "ok": configured,
        "service": APP_NAME,
        "model": MODEL_NAME,
        "model_file_configured": configured,
    }


@app.post("/v1/chat/completions")
def chat_completions(payload: ChatRequest, _authorized: bool = Depends(require_service_key)):
    try:
        model = get_model()
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Local model is not ready: {exc.__class__.__name__}.") from exc

    total_chars = sum(len(message.content) for message in payload.messages)
    if total_chars > MAX_CONTEXT_CHARS:
        raise HTTPException(status_code=413, detail="Conversation is too long.")

    messages = [{"role": message.role, "content": message.content} for message in payload.messages]
    try:
        result = model.create_chat_completion(
            messages=messages,
            temperature=payload.temperature,
            max_tokens=min(payload.max_tokens, MAX_MAX_TOKENS),
            response_format=payload.response_format,
        )
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Local model request failed: {exc.__class__.__name__}.") from exc

    return {
        "id": result.get("id", "studymeld-local"),
        "object": "chat.completion",
        "model": MODEL_NAME,
        "choices": result.get("choices", []),
        "usage": result.get("usage", {}),
    }
