import time
from typing import Any, Dict, Optional, Tuple

from polycore.analyzer import analyze_request
from polycore.device import get_device_metrics
from polycore.network import check_network
from polycore.router import route_request
from polycore.utils import get_logger
from services.inference import SimulatedInferenceService

logger = get_logger("runtime")


# Null-safe device fallback — no hardcoded fake numeric values
_DEVICE_FALLBACK: Dict[str, Any] = {
    "battery": None,
    "charging_status": None,
    "cpu": None,
    "ram": None,
    "available_ram_mb": None,
    "total_ram_mb": None,
    "temperature": None,
    "os": "Unknown",
    "architecture": "Unknown",
}

# Null-safe network fallback
_NETWORK_FALLBACK: Dict[str, Any] = {
    "connected": False,
    "status": "Offline",
    "quality": "Offline",
    "latency_ms": None,
    "packet_loss": 100.0,
}


def _build_pipeline_core(
    prompt: str,
    device_provider,
    network_provider,
    override_model: Optional[str] = None,
) -> Tuple[Dict, Dict, Dict, Dict, float, float, float, float]:
    """
    Shared pipeline stages: analysis -> device -> network -> routing.
    Extracted to eliminate duplication between run() and run_stream().
    Returns (analysis, device, network, routing_decision, analysis_ms, device_ms, network_ms, routing_ms).
    """
    logger.info("CHAT REQUEST RECEIVED -> Prompt: '%s'", prompt[:60])

    t1_start = time.perf_counter()
    analysis = analyze_request(prompt)
    analysis_ms = round((time.perf_counter() - t1_start) * 1000.0, 2)

    t2_start = time.perf_counter()
    try:
        device = device_provider() if callable(device_provider) else device_provider
        if not isinstance(device, dict):
            raise ValueError("device_provider returned non-dict result")
    except Exception as exc:
        logger.warning("Error fetching device telemetry: %s — using null fallback", exc)
        device = dict(_DEVICE_FALLBACK)
    device_ms = round((time.perf_counter() - t2_start) * 1000.0, 2)

    t3_start = time.perf_counter()
    try:
        network = network_provider() if callable(network_provider) else network_provider
        if not isinstance(network, dict):
            raise ValueError("network_provider returned non-dict result")
    except Exception as exc:
        logger.warning("Error fetching network telemetry: %s — using offline fallback", exc)
        network = dict(_NETWORK_FALLBACK)
    network_ms = round((time.perf_counter() - t3_start) * 1000.0, 2)

    logger.info("TELEMETRY COMPLETE -> Device Battery: %s, Network Status: %s", device.get("battery"), network.get("status"))

    t4_start = time.perf_counter()
    logger.info("ROUTING STARTED")
    routing_decision = route_request(
        task=analysis["task"],
        complexity=analysis["complexity"],
        privacy=analysis["privacy"],
        device_metrics=device,
        network_metrics=network,
        prompt_length=analysis.get("prompt_length", len(prompt)),
        estimated_tokens=analysis.get("estimated_tokens", 0),
    )
    if override_model and override_model.strip().lower() not in {"auto", "polyglot"}:
        norm = override_model.strip().lower()
        if "gemini" in norm or "cloud" in norm:
            routing_decision["selected_model"] = "Gemini 2.0 Flash"
            routing_decision["execution"] = "Cloud"
            routing_decision["reasons"] = ["User explicitly selected Gemini 2.0 Cloud API."]
        elif "ollama" in norm or "phi" in norm or "local" in norm:
            routing_decision["selected_model"] = "Ollama (Phi-3 Local)"
            routing_decision["execution"] = "Local"
            routing_decision["reasons"] = ["User explicitly selected Local Ollama Phi-3 engine."]

    routing_ms = round((time.perf_counter() - t4_start) * 1000.0, 2)
    logger.info("ROUTING COMPLETE -> SELECTED MODEL: %s (%s)", routing_decision["selected_model"], routing_decision["execution"])

    return analysis, device, network, routing_decision, analysis_ms, device_ms, network_ms, routing_ms


def _build_response_payload(
    prompt: str,
    analysis: Dict,
    device: Dict,
    network: Dict,
    routing_decision: Dict,
    analysis_ms: float,
    device_ms: float,
    network_ms: float,
    routing_ms: float,
    provider_ms: float,
    total_ms: float,
    response_text: str,
    followup_questions: list,
) -> Dict[str, Any]:
    """Assembles the final unified response dict from all pipeline stages."""
    return {
        "prompt": prompt,
        "task": analysis["task"],
        "complexity": analysis["complexity"],
        "privacy": analysis["privacy"],
        "analysis": {
            "prompt": prompt,
            "task": analysis["task"],
            "complexity": analysis["complexity"],
            "privacy": analysis["privacy"],
            "estimated_tokens": analysis["estimated_tokens"],
        },
        "device": {
            "battery": device.get("battery"),
            "charging_status": device.get("charging_status"),
            "cpu": device.get("cpu"),
            "ram": device.get("ram"),
            "available_ram_mb": device.get("available_ram_mb"),
            "total_ram_mb": device.get("total_ram_mb"),
            "temperature": device.get("temperature"),
            "os": device.get("os"),
            "architecture": device.get("architecture"),
        },
        "network": {
            "status": "Connected" if network.get("connected") else "Offline",
            "quality": network.get("quality"),
            "latency_ms": network.get("latency_ms"),
            "packet_loss": network.get("packet_loss"),
        },
        "runtime": {
            "selected_model": routing_decision["selected_model"],
            "confidence": routing_decision["confidence"],
            "score": routing_decision["score"],
            "device_suitability_score": routing_decision.get("device_suitability_score"),
            "estimated_latency": routing_decision["estimated_latency"],
            "execution": routing_decision["execution"],
            "reasons": routing_decision["reasons"],
            "device_summary": routing_decision.get("device_summary"),
            "network_summary": routing_decision.get("network_summary"),
            "workload_summary": routing_decision.get("workload_summary"),
        },
        "diagnostics": {
            "analysis_latency_ms": analysis_ms,
            "device_read_latency_ms": device_ms,
            "network_check_latency_ms": network_ms,
            "routing_latency_ms": routing_ms,
            "provider_latency_ms": provider_ms,
            "total_latency_ms": total_ms,
        },
        "response": response_text,
        "followup_questions": followup_questions,
    }


class RuntimeEngine:
    """Coordinates analysis, telemetry, routing, and inference execution."""

    def __init__(self) -> None:
        self.inference_service = SimulatedInferenceService()

    def run(
        self,
        prompt: str,
        chat_messages: Optional[list] = None,
        device_provider=get_device_metrics,
        network_provider=check_network,
        override_model: Optional[str] = None,
    ) -> Dict[str, Any]:
        logger.info("Initializing PolyCore orchestration pipeline...")
        start_total = time.perf_counter()

        analysis, device, network, routing_decision, analysis_ms, device_ms, network_ms, routing_ms = \
            _build_pipeline_core(prompt, device_provider, network_provider, override_model=override_model)

        logger.info("LLM REQUEST STARTED")
        t_provider_start = time.perf_counter()
        response_payload = self.inference_service.generate_response(
            prompt=prompt,
            task=analysis["task"],
            selected_model=routing_decision["selected_model"],
            messages=chat_messages,
        )
        provider_ms = round((time.perf_counter() - t_provider_start) * 1000.0, 2)
        total_ms = round((time.perf_counter() - start_total) * 1000.0, 2)
        logger.info("LLM RESPONSE RECEIVED -> Length: %d chars in %.2fms", len(response_payload.get("text", "")), provider_ms)

        res = _build_response_payload(
            prompt=prompt,
            analysis=analysis,
            device=device,
            network=network,
            routing_decision=routing_decision,
            analysis_ms=analysis_ms,
            device_ms=device_ms,
            network_ms=network_ms,
            routing_ms=routing_ms,
            provider_ms=provider_ms,
            total_ms=total_ms,
            response_text=response_payload["text"],
            followup_questions=response_payload.get("followup_questions", []),
        )
        logger.info("HTTP RESPONSE RETURNED")
        return res

    def run_stream(
        self,
        prompt: str,
        chat_messages: Optional[list] = None,
        device_provider=get_device_metrics,
        network_provider=check_network,
        override_model: Optional[str] = None,
    ):
        start_total = time.perf_counter()

        analysis, device, network, routing_decision, analysis_ms, device_ms, network_ms, routing_ms = \
            _build_pipeline_core(prompt, device_provider, network_provider, override_model=override_model)

        initial_metadata = {
            "prompt": prompt,
            "task": analysis["task"],
            "complexity": analysis["complexity"],
            "privacy": analysis["privacy"],
            "analysis": {
                "prompt": prompt,
                "task": analysis["task"],
                "complexity": analysis["complexity"],
                "privacy": analysis["privacy"],
                "estimated_tokens": analysis["estimated_tokens"],
            },
            "device": {
                "battery": device.get("battery"),
                "charging_status": device.get("charging_status"),
                "cpu": device.get("cpu"),
                "ram": device.get("ram"),
                "available_ram_mb": device.get("available_ram_mb"),
                "total_ram_mb": device.get("total_ram_mb"),
                "temperature": device.get("temperature"),
                "os": device.get("os"),
                "architecture": device.get("architecture"),
            },
            "network": {
                "status": "Connected" if network.get("connected") else "Offline",
                "quality": network.get("quality"),
                "latency_ms": network.get("latency_ms"),
                "packet_loss": network.get("packet_loss"),
            },
            "runtime": {
                "selected_model": routing_decision["selected_model"],
                "confidence": routing_decision["confidence"],
                "score": routing_decision["score"],
                "device_suitability_score": routing_decision.get("device_suitability_score"),
                "estimated_latency": routing_decision["estimated_latency"],
                "execution": routing_decision["execution"],
                "reasons": routing_decision["reasons"],
                "device_summary": routing_decision.get("device_summary"),
                "network_summary": routing_decision.get("network_summary"),
                "workload_summary": routing_decision.get("workload_summary"),
            },
            "diagnostics": {
                "analysis_latency_ms": analysis_ms,
                "device_read_latency_ms": device_ms,
                "network_check_latency_ms": network_ms,
                "routing_latency_ms": routing_ms,
                "provider_latency_ms": None,  # Populated in the 'done' event
                "total_latency_ms": 0.0,
            },
        }

        yield ("metadata", initial_metadata)

        accumulated_text = []
        logger.info("LLM REQUEST STARTED")
        t_provider_start = time.perf_counter()
        token_stream = self.inference_service.generate_response_stream(
            prompt=prompt,
            task=analysis["task"],
            selected_model=routing_decision["selected_model"],
            messages=chat_messages,
        )
        for token in token_stream:
            accumulated_text.append(token)
            yield ("token", token)

        provider_ms = round((time.perf_counter() - t_provider_start) * 1000.0, 2)
        logger.info("LLM RESPONSE RECEIVED -> Full Stream Done in %.2fms", provider_ms)

        full_text = "".join(accumulated_text)
        from services.inference import generate_followup_questions
        followups = generate_followup_questions(
            prompt=prompt,
            response_text=full_text,
            task=analysis["task"],
            messages=chat_messages,
        )
        yield ("followups", followups)

        total_ms = round((time.perf_counter() - start_total) * 1000.0, 2)
        logger.info("HTTP RESPONSE RETURNED")
        yield ("done", {"provider_latency_ms": provider_ms, "total_latency_ms": total_ms})


runtime_engine = RuntimeEngine()


def run_pipeline(
    prompt: str,
    chat_messages: Optional[list] = None,
    device_provider=get_device_metrics,
    network_provider=check_network,
    override_model: Optional[str] = None,
) -> Dict[str, Any]:
    return runtime_engine.run(
        prompt,
        chat_messages=chat_messages,
        device_provider=device_provider,
        network_provider=network_provider,
        override_model=override_model,
    )


def run_pipeline_stream(
    prompt: str,
    chat_messages: Optional[list] = None,
    device_provider=get_device_metrics,
    network_provider=check_network,
    override_model: Optional[str] = None,
):
    yield from runtime_engine.run_stream(
        prompt,
        chat_messages=chat_messages,
        device_provider=device_provider,
        network_provider=network_provider,
        override_model=override_model,
    )



