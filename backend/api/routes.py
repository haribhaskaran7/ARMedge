from typing import Any, Dict, Optional
import json

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse

from polycore.models import get_models
from polycore.runtime import run_pipeline, run_pipeline_stream
from polycore.utils import get_logger
from schemas.request import AnalyzeRequest, ChatRequest
from schemas.response import AnalyzeResponse
from services.metrics import telemetry_service

logger = get_logger("api_routes")

router = APIRouter()
_latest_runtime: Optional[Dict[str, Any]] = None


def _set_latest_runtime(payload: Dict[str, Any]) -> None:
    global _latest_runtime
    _latest_runtime = payload


@router.post("/analyze", response_model=AnalyzeResponse)
def analyze_prompt(request: AnalyzeRequest):
    """Analyze a prompt and return the full orchestration decision payload."""
    if not request.prompt.strip():
        raise HTTPException(status_code=400, detail="Prompt cannot be empty")

    logger.info("Received request to analyze prompt: %s", request.prompt[:60])
    try:
        result = run_pipeline(
            prompt=request.prompt,
            device_provider=telemetry_service.get_device_telemetry,
            network_provider=telemetry_service.get_network_telemetry,
        )
        _set_latest_runtime(result)
        return result
    except ValueError as exc:
        logger.warning("Invalid prompt received: %s", exc)
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:  # pragma: no cover - defensive guard
        logger.error("Pipeline execution failed: %s", exc, exc_info=True)
        raise HTTPException(status_code=500, detail="Internal Orchestration Pipeline Error") from exc


@router.post("/chat", response_model=AnalyzeResponse)
def chat(request: ChatRequest):
    """Chat endpoint that accepts a message or conversation history and routes it through the runtime pipeline."""
    messages = []
    if request.messages:
        messages.extend([(m.model_dump() if hasattr(m, "model_dump") else m.dict()) for m in request.messages])
    if request.message and (not messages or messages[-1]["content"] != request.message):
        messages.append({"role": "user", "content": request.message})

    if not messages:
        raise HTTPException(status_code=400, detail="A user message is required for chat.")

    last_user = next((m for m in reversed(messages) if m["role"] == "user"), None)
    if last_user is None or not last_user["content"].strip():
        raise HTTPException(status_code=400, detail="A user message is required for chat.")

    logger.info("Received chat request with %d message(s)", len(messages))
    try:
        result = run_pipeline(
            prompt=last_user["content"],
            chat_messages=messages,
            device_provider=telemetry_service.get_device_telemetry,
            network_provider=telemetry_service.get_network_telemetry,
            override_model=request.model,
        )
        _set_latest_runtime(result)
        return result
    except ValueError as exc:
        logger.warning("Invalid chat request received: %s", exc)
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:  # pragma: no cover - defensive guard
        logger.error("Chat pipeline execution failed: %s", exc, exc_info=True)
        raise HTTPException(status_code=500, detail="Internal Orchestration Pipeline Error") from exc


@router.post("/chat/stream")
def chat_stream(request: ChatRequest):
    """Streaming SSE endpoint for real-time model inference and token delivery."""
    messages = []
    if request.messages:
        messages.extend([(m.model_dump() if hasattr(m, "model_dump") else m.dict()) for m in request.messages])
    if request.message and (not messages or messages[-1]["content"] != request.message):
        messages.append({"role": "user", "content": request.message})

    if not messages:
        raise HTTPException(status_code=400, detail="A user message is required for chat.")

    last_user = next((m for m in reversed(messages) if m["role"] == "user"), None)
    if last_user is None or not last_user["content"].strip():
        raise HTTPException(status_code=400, detail="A user message is required for chat.")

    logger.info("Received chat stream request with %d message(s)", len(messages))

    def sse_generator():
        try:
            stream_gen = run_pipeline_stream(
                prompt=last_user["content"],
                chat_messages=messages,
                device_provider=telemetry_service.get_device_telemetry,
                network_provider=telemetry_service.get_network_telemetry,
                override_model=request.model,
            )
            for event_type, payload in stream_gen:
                if event_type == "metadata":
                    _set_latest_runtime(payload)
                yield f"event: {event_type}\ndata: {json.dumps(payload)}\n\n"
        except GeneratorExit:
            logger.info("Client closed connection during chat stream.")
            return
        except Exception as exc:
            logger.error("Error in streaming chat generator: %s", exc, exc_info=True)
            yield f"event: error\ndata: {json.dumps({'error': str(exc)})}\n\n"

    return StreamingResponse(sse_generator(), media_type="text/event-stream")



@router.get("/models")
def list_available_models():
    """Return metadata about all configured AI execution engines."""
    return {"models": get_models()}


@router.get("/device")
def get_current_device_status():
    """Return the most recent device telemetry snapshot."""
    return telemetry_service.get_device_telemetry()


@router.get("/network")
def run_current_network_check():
    """Return the most recent network telemetry snapshot."""
    return telemetry_service.get_network_telemetry()


@router.get("/runtime")
def get_runtime():
    """Return the most recent orchestration runtime output."""
    if _latest_runtime is None:
        return {"message": "No runtime has been executed yet."}
    return _latest_runtime


@router.get("/validation")
@router.get("/arm/validation")
def get_arm_validation_summary():
    """
    Returns structured runtime architecture & execution provenance validation
    reporting live device telemetry and hardware execution environment.
    """
    dev = telemetry_service.get_device_telemetry()
    net = telemetry_service.get_network_telemetry()
    models = get_models()

    local_model = next((m for m in models if m.get("execution_type") == "Local"), {})
    local_avail = bool(local_model.get("available"))

    arch = str(dev.get("architecture", "Unknown"))
    is_arm64 = arch.lower() in ["arm64", "aarch64"]

    last_runtime = _latest_runtime or {}
    runtime_info = last_runtime.get("runtime", {})

    execution_mode = runtime_info.get("execution", "Local" if local_avail else "Cloud")
    provider = runtime_info.get("selected_model", "Ollama (Local)" if local_avail else "Gemini (Cloud)")

    prov_str = f"{'ARM64' if is_arm64 else arch} CPU-based local inference" if execution_mode == "Local" else "Cloud API offloaded inference"

    return {
        "architecture": arch,
        "arm64": is_arm64,
        "processor": dev.get("processor", "Unknown"),
        "cpu_cores_logical": dev.get("cpu_cores_logical"),
        "cpu_cores_physical": dev.get("cpu_cores_physical"),
        "local_runtime": "Available" if local_avail else "Unavailable",
        "local_model": "phi3",
        "execution_mode": execution_mode.lower(),
        "provider": provider,
        "battery": f"{dev.get('battery')}%" if dev.get("battery") is not None else "N/A",
        "ram": f"{dev.get('ram')}%" if dev.get("ram") is not None else "N/A",
        "cpu": f"{dev.get('cpu')}%" if dev.get("cpu") is not None else "N/A",
        "temperature": dev.get("temperature"),
        "network": net.get("status", "Offline"),
        "latency_ms": f"{net.get('latency_ms'):.1f} ms" if net.get("latency_ms") is not None else "N/A",
        "execution_provenance": prov_str,
    }


@router.get("/demo/health")
def demo_health_check():
    """Hackathon Demo Health Check endpoint reporting status of all system components without exposing API keys."""
    dev = telemetry_service.get_device_telemetry()
    net = telemetry_service.get_network_telemetry()
    models = get_models()

    local_model = next((m for m in models if m.get("execution_type") == "Local"), {})
    cloud_model = next((m for m in models if m.get("execution_type") == "Cloud"), {})

    return {
        "backend": "Online",
        "ollama": "Available" if local_model.get("available") else "Unavailable",
        "gemini": "Available" if cloud_model.get("available") else "Unavailable",
        "telemetry": "Available" if (dev.get("battery") is not None or dev.get("cpu") is not None) else "Partial",
        "network": "Connected" if net.get("connected") else "Offline",
        "system": {
            "os": dev.get("os", "Unknown"),
            "architecture": dev.get("architecture", "Unknown"),
            "arm_ready": dev.get("architecture", "").lower() in ["arm64", "aarch64"],
            "temperature_supported": dev.get("temperature") is not None,
        }
    }


@router.post("/benchmark")
def run_side_by_side_benchmark(request: AnalyzeRequest):
    """
    Controlled benchmark execution path running the same prompt through both
    Ollama (Local) and Gemini (Cloud) using real measurements without bypassing the runtime architecture.
    """
    if not request.prompt.strip():
        raise HTTPException(status_code=400, detail="Prompt cannot be empty for benchmark")

    import time
    from services.inference import SimulatedInferenceService
    from polycore.analyzer import analyze_request
    from polycore.router import route_request

    prompt = request.prompt
    analysis = analyze_request(prompt)
    dev = telemetry_service.get_device_telemetry()
    net = telemetry_service.get_network_telemetry()

    service = SimulatedInferenceService()

    # 1. Measure Local (Ollama)
    t_local_start = time.perf_counter()
    local_err = None
    local_text = ""
    try:
        local_text = service.ollama_provider.generate_response(prompt=prompt, task=analysis["task"])
    except Exception as exc:
        local_err = str(exc)
        local_text = f"[Ollama Error]: {exc}"
    t_local_end = time.perf_counter()
    local_latency_ms = round((t_local_end - t_local_start) * 1000.0, 2)

    # 2. Measure Cloud (Gemini)
    t_cloud_start = time.perf_counter()
    cloud_err = None
    cloud_text = ""
    try:
        cloud_text = service.gemini_provider.generate_response(prompt=prompt, task=analysis["task"])
    except Exception as exc:
        cloud_err = str(exc)
        cloud_text = f"[Gemini Error]: {exc}"
    t_cloud_end = time.perf_counter()
    cloud_latency_ms = round((t_cloud_end - t_cloud_start) * 1000.0, 2)

    # 3. Decision via router
    decision = route_request(
        task=analysis["task"],
        complexity=analysis["complexity"],
        privacy=analysis["privacy"],
        device_metrics=dev,
        network_metrics=net,
        prompt_length=len(prompt),
        estimated_tokens=analysis.get("estimated_tokens", 0)
    )

    local_success = not local_err and not local_text.startswith("[Ollama") and not local_text.startswith("[Engine Error]")
    cloud_success = not cloud_err and not cloud_text.startswith("[Gemini") and not cloud_text.startswith("[Engine Error]")
    selected_exec = decision.get("execution", "Local")
    selected_latency = local_latency_ms if selected_exec == "Local" else cloud_latency_ms
    selected_success = local_success if selected_exec == "Local" else cloud_success

    return {
        "prompt": prompt,
        "task": analysis["task"],
        "complexity": analysis["complexity"],
        "privacy": analysis["privacy"],
        "device": {
            "battery": f"{dev.get('battery')}%" if dev.get("battery") is not None else "N/A",
            "ram": f"{dev.get('ram')}%" if dev.get("ram") is not None else "N/A",
            "cpu": f"{dev.get('cpu')}%" if dev.get("cpu") is not None else "N/A",
            "temperature": dev.get("temperature"),
            "os": dev.get("os", "Unknown"),
            "architecture": dev.get("architecture", "Unknown"),
            "condition": decision.get("device_summary", {}).get("condition", "Unknown"),
            "suitability_score": decision.get("device_suitability_score", 50.0),
        },
        "network": {
            "connected": net.get("connected", False),
            "status": net.get("status", "Offline"),
            "quality": net.get("quality", "Offline"),
            "latency_ms": f"{net.get('latency_ms'):.1f} ms" if net.get("latency_ms") is not None else "N/A",
        },
        "routing": {
            "provider": decision.get("selected_model"),
            "execution_mode": selected_exec,
            "reason": decision["reasons"][0] if decision.get("reasons") else "",
            "confidence": f"{decision.get('confidence')}%",
            "suitability_score": decision.get("device_suitability_score", 50.0),
        },
        "routing_decision": decision,
        "local": {
            "model": "Ollama (Local)",
            "execution": "Local",
            "latency_ms": local_latency_ms,
            "network_latency_ms": 0.0,
            "response": local_text,
            "status": "Success" if local_success else "Error"
        },
        "cloud": {
            "model": "Gemini (Cloud)",
            "execution": "Cloud",
            "latency_ms": cloud_latency_ms,
            "network_latency_ms": net.get("latency_ms", 0.0),
            "response": cloud_text,
            "status": "Success" if cloud_success else "Error"
        },
        "inference": {
            "selected_latency_ms": selected_latency,
            "selected_status": "Success" if selected_success else "Error",
            "success": selected_success,
            "fallback": False
        },
        "comparison": {
            "latency": {"local": f"{local_latency_ms} ms", "cloud": f"{cloud_latency_ms} ms"},
            "network": {"local": "0 ms", "cloud": f"{net.get('latency_ms', 0.0)} ms"},
            "battery": {"local": f"{dev.get('battery')}%" if dev.get('battery') is not None else "N/A", "cloud": "N/A (Offloaded)"},
            "execution": {"local": "Local", "cloud": "Cloud"},
            "cost": {"local": "Free / On-Device", "cloud": "Cloud API Key"},
            "status": {
                "local": "Success" if local_success else "Error",
                "cloud": "Success" if cloud_success else "Error"
            }
        }
    }


@router.post("/demo/simulate")
def simulate_demo_scenario(request: Dict[str, Any]):
    """
    Demonstration mechanism for testing different routing conditions without modifying real system hardware values.
    Returns simulated telemetry payloads clearly labeled with 'DEMO / SIMULATION MODE'.
    """
    scenario = request.get("scenario", "scenario_1")
    prompt = request.get("prompt", "Analyze this technical scenario.")

    scenarios = {
        "scenario_1": {
            "label": "DEMO / SIMULATION MODE: Scenario 1 - Simple Prompt + Good Resources",
            "prompt": "Say hello and explain 2+2.",
            "device": {"battery": 95.0, "cpu": 12.0, "ram": 25.0, "temperature": 38.0, "os": "Windows", "architecture": "AMD64"},
            "network": {"connected": True, "quality": "Excellent", "latency_ms": 15.0, "packet_loss": 0.0},
        },
        "scenario_2": {
            "label": "DEMO / SIMULATION MODE: Scenario 2 - Complex Coding Prompt",
            "prompt": "Write a Python script to optimize memory allocation in a multi-threaded queue.",
            "device": {"battery": 85.0, "cpu": 20.0, "ram": 35.0, "temperature": 40.0, "os": "Windows", "architecture": "AMD64"},
            "network": {"connected": True, "quality": "Excellent", "latency_ms": 20.0, "packet_loss": 0.0},
        },
        "scenario_3": {
            "label": "DEMO / SIMULATION MODE: Scenario 3 - Poor Network",
            "prompt": "Summarize this research paper.",
            "device": {"battery": 80.0, "cpu": 15.0, "ram": 30.0, "temperature": 39.0, "os": "Windows", "architecture": "AMD64"},
            "network": {"connected": True, "quality": "Poor", "latency_ms": 350.0, "packet_loss": 12.5},
        },
        "scenario_4": {
            "label": "DEMO / SIMULATION MODE: Scenario 4 - Offline Mode",
            "prompt": "Translate this phrase into French.",
            "device": {"battery": 75.0, "cpu": 18.0, "ram": 28.0, "temperature": 37.0, "os": "Windows", "architecture": "AMD64"},
            "network": {"connected": False, "quality": "Offline", "latency_ms": 0.0, "packet_loss": 100.0},
        },
        "scenario_5": {
            "label": "DEMO / SIMULATION MODE: Scenario 5 - Low Battery Condition (<20%)",
            "prompt": "What is the capital of France?",
            "device": {"battery": 14.0, "cpu": 10.0, "ram": 22.0, "temperature": 36.0, "os": "Windows", "architecture": "AMD64"},
            "network": {"connected": True, "quality": "Good", "latency_ms": 45.0, "packet_loss": 0.0},
        },
        "scenario_6": {
            "label": "DEMO / SIMULATION MODE: Scenario 6 - High RAM Utilization (>85%)",
            "prompt": "Analyze this large dataset log file.",
            "device": {"battery": 60.0, "cpu": 88.0, "ram": 92.0, "temperature": 78.0, "os": "Windows", "architecture": "AMD64"},
            "network": {"connected": True, "quality": "Good", "latency_ms": 50.0, "packet_loss": 0.0},
        },
    }

    selected_scenario = scenarios.get(scenario, scenarios["scenario_1"])

    from polycore.analyzer import analyze_request
    from polycore.router import route_request

    active_prompt = prompt if prompt else selected_scenario["prompt"]
    analysis = analyze_request(active_prompt)
    routing = route_request(
        task=analysis["task"],
        complexity=analysis["complexity"],
        privacy=analysis["privacy"],
        device_metrics=selected_scenario["device"],
        network_metrics=selected_scenario["network"],
        prompt_length=len(active_prompt),
        estimated_tokens=analysis.get("estimated_tokens", 0)
    )

    return {
        "is_demo_mode": True,
        "demo_scenario_label": selected_scenario["label"],
        "scenario_key": scenario,
        "prompt": active_prompt,
        "analysis": analysis,
        "simulated_device": selected_scenario["device"],
        "simulated_network": selected_scenario["network"],
        "routing_decision": routing,
    }


