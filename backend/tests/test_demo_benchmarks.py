"""
test_demo_benchmarks.py
========================
Tests for /demo/health, /benchmark, and /demo/simulate endpoints.
"""
import os
import sys
from unittest.mock import MagicMock, patch

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

import pytest
from fastapi.testclient import TestClient
from app import app

client = TestClient(app)


def test_demo_health_endpoint():
    """Verify GET /api/v1/demo/health returns system readiness breakdown without API key leaks."""
    response = client.get("/api/v1/demo/health")
    assert response.status_code == 200
    body = response.json()

    assert body["backend"] == "Online"
    assert body["ollama"] in {"Available", "Unavailable"}
    assert body["gemini"] in {"Available", "Unavailable"}
    assert body["telemetry"] in {"Available", "Partial"}
    assert body["network"] in {"Connected", "Offline"}

    system = body["system"]
    assert "os" in system
    assert "architecture" in system
    assert isinstance(system["arm_ready"], bool)
    assert isinstance(system["temperature_supported"], bool)

    # Security check: Ensure no API keys are exposed
    json_str = str(body)
    assert "AIzaSy" not in json_str
    assert "GEMINI_API_KEY" not in json_str


def test_demo_simulate_scenarios():
    """Verify POST /api/v1/demo/simulate handles all 6 test scenarios."""
    scenarios = [f"scenario_{i}" for i in range(1, 7)]

    for sc in scenarios:
        response = client.post(
            "/api/v1/demo/simulate",
            json={"scenario": sc, "prompt": "Benchmark prompt"}
        )
        assert response.status_code == 200
        body = response.json()
        assert body["is_demo_mode"] is True
        assert "DEMO / SIMULATION MODE" in body["demo_scenario_label"]
        assert body["scenario_key"] == sc
        assert "simulated_device" in body
        assert "simulated_network" in body
        assert "routing_decision" in body


def test_benchmark_endpoint():
    """Verify POST /api/v1/benchmark returns side-by-side local vs cloud comparison."""
    with patch("services.inference.OllamaProvider.generate_response", return_value="Local response"), \
         patch("services.inference.GeminiProvider.generate_response", return_value="Cloud response"):
        response = client.post(
            "/api/v1/benchmark",
            json={"prompt": "Compare local vs cloud performance."}
        )

    assert response.status_code == 200
    body = response.json()

    assert body["local"]["execution"] == "Local"
    assert body["cloud"]["execution"] == "Cloud"
    assert "comparison" in body

    comp = body["comparison"]
    assert "latency" in comp
    assert "network" in comp
    assert "battery" in comp
    assert "execution" in comp
    assert "cost" in comp
    assert "status" in comp
