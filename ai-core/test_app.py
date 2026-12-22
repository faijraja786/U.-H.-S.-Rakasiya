import app as ai_app
from fastapi.testclient import TestClient


class FakeModel:
    def create_chat_completion(self, **kwargs):
        return {
            "id": "test-completion",
            "choices": [{"message": {"role": "assistant", "content": "Namaste"}}],
            "usage": {"prompt_tokens": 3, "completion_tokens": 2, "total_tokens": 5},
        }


def test_health_reports_model_file_state(monkeypatch):
    monkeypatch.setattr(ai_app, "MODEL_PATH", "/path/that/does/not/exist.gguf")
    response = ai_app.health()
    assert response["service"] == "StudyMeld AI"
    assert response["model_file_configured"] is False


def test_chat_requires_service_key(monkeypatch):
    monkeypatch.setattr(ai_app, "MODEL_API_KEY", "test-secret")
    client = TestClient(ai_app.app)
    response = client.post(
        "/v1/chat/completions",
        json={"messages": [{"role": "user", "content": "Hello"}]},
    )
    assert response.status_code == 401


def test_chat_uses_local_model_with_valid_key(monkeypatch):
    monkeypatch.setattr(ai_app, "MODEL_API_KEY", "test-secret")
    monkeypatch.setattr(ai_app, "get_model", lambda: FakeModel())
    client = TestClient(ai_app.app)
    response = client.post(
        "/v1/chat/completions",
        headers={"Authorization": "Bearer test-secret"},
        json={"messages": [{"role": "user", "content": "Hello"}]},
    )
    assert response.status_code == 200
    assert response.json()["choices"][0]["message"]["content"] == "Namaste"
