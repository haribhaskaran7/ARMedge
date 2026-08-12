import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

import pytest
from unittest.mock import patch
from polycore.models import GEMINI_CLOUD_MODEL, OLLAMA_LOCAL_MODEL
from polycore.runtime import run_pipeline
from polycore.scoring import ScoringEngine


def test_routing_offline_forces_ollama():
    engine = ScoringEngine()
    device = {"battery": 100.0, "cpu": 10.0, "ram": 20.0, "temperature": 35.0}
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
    assert any("Internet is unavailable" in r for r in result["reasons"])


def test_routing_high_privacy_forces_ollama():
    engine = ScoringEngine()
    device = {"battery": 100.0, "cpu": 10.0, "ram": 20.0, "temperature": 35.0}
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
    assert any("High privacy level" in r for r in result["reasons"])


def test_routing_high_complexity_online_selects_gemini():
    engine = ScoringEngine()
    device = {"battery": 90.0, "cpu": 15.0, "ram": 25.0, "temperature": 38.0}
    network = {"connected": True, "quality": "Excellent", "latency_ms": 25.0}

    result = engine.score(
        task="Reasoning",
        complexity="High",
        privacy="Low",
        device_metrics=device,
        network_metrics=network,
        prompt_length=600,
        estimated_tokens=300,
    )

    assert result["selected_model"] == GEMINI_CLOUD_MODEL.name


def test_routing_low_battery_forces_ollama():
    engine = ScoringEngine()
    device = {"battery": 15.0, "cpu": 10.0, "ram": 20.0, "temperature": 35.0}
    network = {"connected": True, "quality": "Good", "latency_ms": 40.0}

    result = engine.score(
        task="General",
        complexity="Low",
        privacy="Low",
        device_metrics=device,
        network_metrics=network,
        prompt_length=40,
        estimated_tokens=15,
    )

    assert result["selected_model"] == OLLAMA_LOCAL_MODEL.name
    assert any("Battery below 20%" in r for r in result["reasons"])


def test_routing_poor_network_selects_ollama():
    engine = ScoringEngine()
    device = {"battery": 80.0, "cpu": 15.0, "ram": 25.0, "temperature": 38.0}
    network = {"connected": True, "quality": "Poor", "latency_ms": 250.0}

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
    assert any("Poor network quality" in r for r in result["reasons"])


def test_run_pipeline_returns_required_routing_fields():
    with patch("polycore.runtime.SimulatedInferenceService.generate_response", return_value={"text": "Mock summary response", "followup_questions": []}):
        res = run_pipeline("Summarize this technical article for me.")

    assert res["runtime"]["selected_model"] in {OLLAMA_LOCAL_MODEL.name, GEMINI_CLOUD_MODEL.name}
    assert isinstance(res["runtime"]["confidence"], int)
    assert isinstance(res["runtime"]["reasons"], list)
    assert "s" in res["runtime"]["estimated_latency"]
    assert "response" in res


