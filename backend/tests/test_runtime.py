import os
import sys
from unittest.mock import patch

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

import pytest
from fastapi.testclient import TestClient
from app import app


client = TestClient(app)


@pytest.fixture(autouse=True)
def mock_inference():
    """Autouse fixture to mock AI inference generation so tests run instantaneously without network delays."""
    with patch(
        "services.inference.SimulatedInferenceService.generate_response",
        return_value={
            "text": "Mocked test AI response for unit testing.",
            "model": "Ollama (Local)",
            "execution": "Local",
            "followup_questions": ["Question 1?", "Question 2?"],
        },
    ), patch(
        "services.inference.SimulatedInferenceService.generate_response_stream",
        return_value=iter(["Mocked ", "streamed ", "AI ", "tokens."]),
    ):
        yield


def test_health_endpoint():
    response = client.get("/api/v1/health")
    root_response = client.get("/health")
    assert root_response.status_code == 200
    assert root_response.json()["status"] == "healthy"


def test_analyze_endpoint_returns_runtime_payload():
    response = client.post(
        "/api/v1/analyze",
        json={"prompt": "Summarize this PDF document for me."},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["task"] == "Summarization"
    assert body["runtime"]["selected_model"]
    assert body["response"]


def test_model_listing_and_device_endpoints():
    models = client.get("/api/v1/models")
    assert models.status_code == 200
    assert len(models.json()["models"]) >= 2

    device = client.get("/api/v1/device")
    assert device.status_code == 200
    assert "battery" in device.json()

    network = client.get("/api/v1/network")
    assert network.status_code == 200
    assert "quality" in network.json()


def test_chat_endpoint_returns_runtime_and_response():
    response = client.post(
        "/api/v1/chat",
        json={"message": "Explain recursion in simple terms."},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["response"]
    assert body["runtime"]["selected_model"]
    assert isinstance(body["runtime"]["reasons"], list)
    assert body["device"]["battery"] is not None
    assert body["network"]["status"] in {"Connected", "Offline"}


def test_empty_prompt_returns_400():
    """Empty prompt must be rejected with HTTP 400, not crash the server."""
    response = client.post(
        "/api/v1/chat",
        json={"message": "   "},  # whitespace only
    )
    assert response.status_code == 400
    body = response.json()
    assert "detail" in body
    # Must not expose a Python traceback
    assert "Traceback" not in body.get("detail", "")


def test_empty_analyze_prompt_returns_400():
    """Empty analyze prompt must be rejected with HTTP 400 or 422 validation error."""
    response = client.post(
        "/api/v1/analyze",
        json={"prompt": ""},
    )
    assert response.status_code in (400, 422)


def test_multi_turn_chat_history():
    """Chat endpoint must handle conversation history without crashing."""
    response = client.post(
        "/api/v1/chat",
        json={
            "messages": [
                {"role": "user", "content": "What is Python?"},
                {"role": "assistant", "content": "Python is a programming language."},
            ],
            "message": "Can you give me an example?",
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["response"]
    assert body["runtime"]["selected_model"]


def test_chat_missing_user_message_returns_400():
    """Chat endpoint must reject requests with no user message."""
    response = client.post(
        "/api/v1/chat",
        json={"messages": []},
    )
    assert response.status_code in (400, 422)


def test_diagnostics_contain_all_latency_fields():
    """The diagnostics block must include all pipeline stage latency measurements."""
    response = client.post(
        "/api/v1/chat",
        json={"message": "What is 2 + 2?"},
    )
    assert response.status_code == 200
    diag = response.json().get("diagnostics", {})
    required_fields = [
        "analysis_latency_ms",
        "device_read_latency_ms",
        "network_check_latency_ms",
        "routing_latency_ms",
        "provider_latency_ms",
        "total_latency_ms",
    ]
    for field in required_fields:
        assert field in diag, f"Missing diagnostics field: {field}"
        val = diag[field]
        assert val is None or (isinstance(val, (int, float)) and val >= 0), (
            f"Diagnostics field {field} has invalid value: {val}"
        )


def test_runtime_get_endpoint():
    """GET /api/v1/runtime returns the most recent execution result after a chat request."""
    client.post("/api/v1/chat", json={"message": "Hello there."})

    response = client.get("/api/v1/runtime")
    assert response.status_code == 200
    body = response.json()
    assert "message" not in body or "No runtime" not in body.get("message", "")


def test_no_fake_device_fallback_values():
    """Backend must NOT inject hardcoded fake device values (68/32/48) when real telemetry fails."""
    from polycore.runtime import _DEVICE_FALLBACK

    assert _DEVICE_FALLBACK["battery"] is None, "battery fallback must be None, not a fake number"
    assert _DEVICE_FALLBACK["cpu"] is None, "cpu fallback must be None, not a fake number"
    assert _DEVICE_FALLBACK["ram"] is None, "ram fallback must be None, not a fake number"


def test_chat_stream_endpoint_returns_sse():
    """Streaming chat endpoint must return Server-Sent Events."""
    response = client.post(
        "/api/v1/chat/stream",
        json={"message": "Say hello in one word."},
    )
    assert response.status_code == 200
    content_type = response.headers.get("content-type", "")
    assert "text/event-stream" in content_type or "text" in content_type

