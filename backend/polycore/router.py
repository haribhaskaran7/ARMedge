from typing import Any, Dict
from polycore.models import OLLAMA_LOCAL_MODEL
from polycore.scoring import ScoringEngine
from polycore.utils import get_logger

logger = get_logger("router")


import time

class Router:
    """Weighted decision engine that chooses the best runtime model."""

    def __init__(self) -> None:
        self._scoring_engine = ScoringEngine()

    def route(
        self,
        task: str,
        complexity: str,
        privacy: str,
        device_metrics: Dict[str, Any],
        network_metrics: Dict[str, Any],
        prompt_length: int = 0,
        estimated_tokens: int = 0,
    ) -> Dict[str, Any]:
        t_start = time.perf_counter()
        decision = self._scoring_engine.score(
            task=task,
            complexity=complexity,
            privacy=privacy,
            device_metrics=device_metrics,
            network_metrics=network_metrics,
            prompt_length=prompt_length,
            estimated_tokens=estimated_tokens,
        )
        t_end = time.perf_counter()
        routing_time_ms = round((t_end - t_start) * 1000.0, 3)

        model = decision["selected_model"]
        execution = "Local" if model == OLLAMA_LOCAL_MODEL.name else "Cloud"

        battery = device_metrics.get("battery", 100.0)
        cpu = device_metrics.get("cpu", 0.0)
        ram = device_metrics.get("ram", 0.0)
        temp = device_metrics.get("temperature")
        temp_str = f"{temp:.1f}°C" if temp is not None else "N/A"
        latency_ms = network_metrics.get("latency_ms", 0.0)
        quality = network_metrics.get("quality", "Offline")

        logger.info(
            "ROUTING DECISION -> Task: %s, Complexity: %s, Privacy: %s, Length: %d chars (%d tokens), "
            "Battery: %s%%, CPU: %s%%, RAM: %s%%, Temp: %s, Latency: %sms, Network: %s | "
            "Selected: %s (%s), Score: %d, Confidence: %d%%, Routing Latency: %.3fms. Reasons: %s",
            task,
            complexity,
            privacy,
            prompt_length,
            estimated_tokens,
            f"{battery:.1f}" if isinstance(battery, (int, float)) else str(battery),
            f"{cpu:.1f}" if isinstance(cpu, (int, float)) else str(cpu),
            f"{ram:.1f}" if isinstance(ram, (int, float)) else str(ram),
            temp_str,
            f"{latency_ms:.1f}" if isinstance(latency_ms, (int, float)) else str(latency_ms),
            quality,
            model,
            execution,
            decision["score"],
            decision["confidence"],
            routing_time_ms,
            " | ".join(decision["reasons"]),
        )

        return {
            "selected_model": model,
            "confidence": decision["confidence"],
            "score": decision["score"],
            "estimated_latency": decision["estimated_latency"],
            "execution": execution,
            "reasons": decision["reasons"],
        }


router = Router()


def route_request(
    task: str,
    complexity: str,
    privacy: str,
    device_metrics: Dict[str, Any],
    network_metrics: Dict[str, Any],
    prompt_length: int = 0,
    estimated_tokens: int = 0,
) -> Dict[str, Any]:
    return router.route(
        task=task,
        complexity=complexity,
        privacy=privacy,
        device_metrics=device_metrics,
        network_metrics=network_metrics,
        prompt_length=prompt_length,
        estimated_tokens=estimated_tokens,
    )

