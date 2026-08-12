from typing import Any, Dict, List, Optional
from polycore.models import GEMINI_CLOUD_MODEL, OLLAMA_LOCAL_MODEL


class ScoringEngine:
    """
    Intelligent weighted routing engine for edge-to-cloud AI optimization.
    Evaluates 11 telemetry & prompt parameters:
    1. Task classification
    2. Prompt complexity (High, Medium, Low)
    3. Prompt length (characters)
    4. Estimated token count
    5. Privacy level (High, Medium, Low)
    6. Battery percentage
    7. RAM utilization
    8. CPU utilization
    9. CPU temperature (°C if available)
    10. Network latency (ms)
    11. Network quality & Internet availability
    """

    def score(
        self,
        task: str,
        complexity: str,
        privacy: str,
        device_metrics: Dict[str, Any],
        network_metrics: Dict[str, Any],
        prompt_length: int = 0,
        estimated_tokens: int = 0,
    ) -> Dict[str, Any]:
        # 1. Extract device telemetry
        battery = float(device_metrics.get("battery", 100.0) if device_metrics.get("battery") is not None else 100.0)
        cpu = float(device_metrics.get("cpu", 0.0) if device_metrics.get("cpu") is not None else 0.0)
        ram = float(device_metrics.get("ram", 0.0) if device_metrics.get("ram") is not None else 0.0)
        temperature: Optional[float] = device_metrics.get("temperature")

        # 2. Extract network telemetry
        connected = bool(network_metrics.get("connected", False))
        quality = str(network_metrics.get("quality", "Offline"))
        latency_ms = float(network_metrics.get("latency_ms", 0.0) if network_metrics.get("latency_ms") is not None else 0.0)

        # Initialize base weights (50.0 neutral base)
        local_score = 50.0
        cloud_score = 50.0
        reasons: List[str] = []

        # ── RULE 1: Internet Availability & Network Quality ─────────────────
        if not connected or quality == "Offline":
            cloud_score = -999.0
            local_score += 50.0
            reasons.append("Internet is unavailable; forcing local execution via Ollama.")
        elif quality in {"Poor", "Weak"} or latency_ms >= 200.0:
            local_score += 35.0
            cloud_score -= 20.0
            reasons.append(f"Poor network quality or high latency ({latency_ms:.1f}ms) favors local execution.")
        elif quality in {"Excellent", "Good"} and latency_ms > 0 and latency_ms < 80.0:
            cloud_score += 20.0

        # ── RULE 2: Privacy Level ───────────────────────────────────────────
        if privacy == "High":
            local_score += 45.0
            cloud_score -= 50.0
            reasons.append("High privacy level requires on-device local execution.")
        elif privacy == "Medium":
            local_score += 15.0
            cloud_score += 5.0
        else:
            cloud_score += 10.0

        # ── RULE 3: Battery Level Threshold ─────────────────────────────────
        if battery < 20.0:
            local_score += 50.0
            cloud_score -= 30.0
            reasons.append(f"Battery below 20% threshold ({battery:.0f}%) prefers lightweight local model.")

        # ── RULE 4: Task Type & Complexity ──────────────────────────────────
        if connected:
            cloud_score += 45.0
            reasons.append("Connected to cloud API; targeting Gemini 2.0 Flash for accurate, detailed answers.")
        if task in {"Coding", "Reasoning", "Math", "Summarization", "Research"} or complexity in {"High", "Medium"}:
            if connected:
                cloud_score += 30.0
                reasons.append(f"Task '{task}' benefits from Gemini 2.0 Cloud LLM reasoning.")

        # ── RULE 5: Very Long Context / Token Count ─────────────────────────
        if prompt_length > 400 or estimated_tokens > 200:
            if connected:
                cloud_score += 30.0
                reasons.append(f"Large prompt context ({estimated_tokens} estimated tokens) favors cloud model window.")
            local_score -= 5.0

        # ── RULE 6: System Hardware Load (CPU, RAM, Temp) ───────────────────
        if cpu > 80.0 or ram > 85.0 or (temperature is not None and temperature > 75.0):
            if connected:
                cloud_score += 25.0
                reasons.append("High system CPU/RAM/thermal load favors cloud offloading.")
            else:
                local_score += 10.0

        # Determine winner
        if connected and cloud_score > local_score:
            best_model = GEMINI_CLOUD_MODEL.name
            winning_score = cloud_score
            margin = cloud_score - max(0.0, local_score)
        else:
            best_model = OLLAMA_LOCAL_MODEL.name
            winning_score = local_score
            margin = local_score - max(0.0, cloud_score)

        # Calculate confidence score (65% to 99%)
        confidence = int(min(99, max(65, 70 + margin * 0.4)))

        # Estimate latency
        if best_model == OLLAMA_LOCAL_MODEL.name:
            est_sec = round(max(0.3, 0.4 + (estimated_tokens or 40) * 0.003), 2)
        else:
            lat_base = (latency_ms / 1000.0) if latency_ms > 0 else 0.15
            est_sec = round(max(0.5, 0.35 + lat_base + (estimated_tokens or 40) * 0.0015), 2)

        estimated_latency = f"{est_sec} s"

        if not reasons:
            reasons.append("Balanced decision based on device telemetry, network status, and prompt complexity.")

        return {
            "selected_model": best_model,
            "confidence": confidence,
            "score": int(winning_score),
            "estimated_latency": estimated_latency,
            "reasons": reasons[:3],
        }


