from dataclasses import asdict, dataclass
from typing import Any, Dict, List


@dataclass
class ModelMetadata:
    name: str
    execution_type: str
    priority: int
    max_complexity: str
    memory_requirement: str
    expected_latency: str
    power_usage: str
    privacy_score: int

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


OLLAMA_LOCAL_MODEL = ModelMetadata(
    name="Ollama (Local)",
    execution_type="Local",
    priority=2,
    max_complexity="Medium",
    memory_requirement="2.4 GB",
    expected_latency="0.5-1.2 s",
    power_usage="Medium",
    privacy_score=95,
)

GEMINI_CLOUD_MODEL = ModelMetadata(
    name="Gemini (Cloud)",
    execution_type="Cloud",
    priority=1,
    max_complexity="High",
    memory_requirement="N/A",
    expected_latency="0.8-2.0 s",
    power_usage="Low (Offloaded)",
    privacy_score=60,
)

# Backwards compatibility aliases for symbol references if needed
TINY_LOCAL_MODEL = OLLAMA_LOCAL_MODEL
MEDIUM_LOCAL_MODEL = OLLAMA_LOCAL_MODEL
CLOUD_MODEL = GEMINI_CLOUD_MODEL

MODELS_REGISTRY: List[ModelMetadata] = [
    OLLAMA_LOCAL_MODEL,
    GEMINI_CLOUD_MODEL,
]


import os
import socket

def check_model_availability(execution_type: str) -> bool:
    if execution_type == "Local":
        try:
            with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
                sock.settimeout(0.2)
                sock.connect(("127.0.0.1", 11434))
                return True
        except Exception:
            return False
    elif execution_type == "Cloud":
        return bool(os.getenv("GEMINI_API_KEY"))
    return True


def get_models() -> List[Dict[str, Any]]:
    """Return the configured model registry in serializable form with real-time status."""
    res = []
    for model in MODELS_REGISTRY:
        d = model.to_dict()
        avail = check_model_availability(model.execution_type)
        d["available"] = avail
        d["status"] = "Available" if avail else "Unavailable"
        res.append(d)
    return res


