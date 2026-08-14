import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

import pytest
from unittest.mock import patch
from polycore.models import GEMINI_CLOUD_MODEL, OLLAMA_LOCAL_MODEL
from polycore.runtime import run_pipeline
from polycore.scoring import ScoringEngine


def test_scenario_a_healthy_device_prefers_local():
    """TEST A — Healthy device prefers local edge execution (Ollama/Phi-3)."""
    engine = ScoringEngine()
    device = {
        "battery": 85.0,
        "cpu": 15.0,
        "ram": 25.0,
        "temperature": 38.0,
        "architecture": "arm64",
        "local_available": True,
    }
    network = {"connected": True, "quality": "Good", "latency_ms": 30.0}

    result = engine.score(
        task="Reasoning",
        complexity="Medium",
        privacy="Low",
        device_metrics=device,
        network_metrics=network,
        prompt_length=150,
        estimated_tokens=60,
    )

    assert result["selected_model"] == OLLAMA_LOCAL_MODEL.name
    assert result["device_summary"]["condition"] == "Healthy"
    assert result["device_suitability_score"] >= 65.0
    assert any("Healthy" in r for r in result["reasons"])


def test_scenario_b_constrained_device_selects_cloud():
    """TEST B — Resource-constrained device (low battery, high RAM/CPU/temp) selects cloud (Gemini)."""
    engine = ScoringEngine()
    device = {
        "battery": 12.0,
        "cpu": 88.0,
        "ram": 92.0,
        "temperature": 82.0,
        "architecture": "arm64",
        "local_available": True,
    }
    network = {"connected": True, "quality": "Good", "latency_ms": 35.0}

    result = engine.score(
        task="General",
        complexity="Medium",
        privacy="Low",
        device_metrics=device,
        network_metrics=network,
        prompt_length=200,
        estimated_tokens=80,
    )

    assert result["selected_model"] == GEMINI_CLOUD_MODEL.name
    assert result["device_summary"]["condition"] == "Constrained"
    assert result["device_suitability_score"] < 40.0
    assert any("Constrained" in r or "Low battery" in r for r in result["reasons"])


def test_scenario_c_poor_network_healthy_device_prefers_local():
    """TEST C — Poor network with healthy device prefers local execution instead of cloud."""
    engine = ScoringEngine()
    device = {
        "battery": 80.0,
        "cpu": 15.0,
        "ram": 25.0,
        "temperature": 38.0,
        "architecture": "arm64",
        "local_available": True,
    }
    network = {"connected": True, "quality": "Poor", "latency_ms": 350.0}

    result = engine.score(
        task="General",
        complexity="Low",
        privacy="Low",
        device_metrics=device,
        network_metrics=network,
        prompt_length=100,
        estimated_tokens=40,
    )

    assert result["selected_model"] == OLLAMA_LOCAL_MODEL.name
    assert any("latency" in r.lower() or "healthy" in r.lower() for r in result["reasons"])


def test_scenario_d_offline_healthy_device_forces_local():
    """TEST D — Offline mode forces local execution even when device is healthy."""
    engine = ScoringEngine()
    device = {
        "battery": 90.0,
        "cpu": 10.0,
        "ram": 20.0,
        "temperature": 35.0,
        "architecture": "arm64",
        "local_available": True,
    }
    network = {"connected": False, "quality": "Offline", "latency_ms": 0.0}

    result = engine.score(
        task="Coding",
        complexity="High",
        privacy="Low",
        device_metrics=device,
        network_metrics=network,
        prompt_length=500,
        estimated_tokens=250,
    )

    assert result["selected_model"] == OLLAMA_LOCAL_MODEL.name
    assert any("unavailable" in r.lower() for r in result["reasons"])


def test_scenario_e_privacy_sensitive_request_forces_local():
    """TEST E — High privacy level forces local execution regardless of network."""
    engine = ScoringEngine()
    device = {
        "battery": 85.0,
        "cpu": 15.0,
        "ram": 25.0,
        "temperature": 38.0,
        "architecture": "arm64",
        "local_available": True,
    }
    network = {"connected": True, "quality": "Excellent", "latency_ms": 15.0}

    result = engine.score(
        task="General",
        complexity="Low",
        privacy="High",
        device_metrics=device,
        network_metrics=network,
        prompt_length=50,
        estimated_tokens=20,
    )

    assert result["selected_model"] == OLLAMA_LOCAL_MODEL.name
    assert any("privacy" in r.lower() for r in result["reasons"])


def test_run_pipeline_returns_required_routing_fields():
    with patch("polycore.runtime.SimulatedInferenceService.generate_response", return_value={"text": "Mock summary response", "followup_questions": []}):
        res = run_pipeline("Summarize this technical article for me.")

    assert res["runtime"]["selected_model"] in {OLLAMA_LOCAL_MODEL.name, GEMINI_CLOUD_MODEL.name}
    assert isinstance(res["runtime"]["confidence"], int)
    assert isinstance(res["runtime"]["reasons"], list)
    assert "s" in res["runtime"]["estimated_latency"]
    assert "device_summary" in res["runtime"]
    assert "device_suitability_score" in res["runtime"]
    assert "response" in res
