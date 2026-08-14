import socket
from typing import Any, Dict, List, Optional
from polycore.models import GEMINI_CLOUD_MODEL, OLLAMA_LOCAL_MODEL


def _is_local_model_available() -> bool:
    """Fast check to verify if local Ollama engine is listening on port 11434."""
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
            sock.settimeout(0.2)
            sock.connect(("127.0.0.1", 11434))
            return True
    except Exception:
        return False


class ScoringEngine:
    """
    Device-First Adaptive AI Routing Engine for ARM Edge Computing.

    Optimization Objective:
    "What can this device efficiently handle RIGHT NOW?"

    Architecture Hierarchy:
    1. DEVICE CONDITION (PRIMARY FACTOR)
       - Battery health & level
       - RAM pressure / availability
       - CPU utilization
       - CPU / System thermal condition
       - Local model availability & ARM capability
    2. NETWORK CONDITION (SECONDARY FACTOR)
       - Internet availability
       - Latency & connection quality
    3. WORKLOAD CHARACTERISTICS (SECONDARY FACTOR)
       - Task complexity & token count
       - Task type
       - Hard Privacy constraint (High privacy requires on-device local execution)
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
        reasons: List[str] = []

        # ── 1. EXTRACT TELEMETRY & METRICS ─────────────────────────────────
        raw_battery = device_metrics.get("battery")
        battery = float(raw_battery) if raw_battery is not None else 100.0

        raw_cpu = device_metrics.get("cpu")
        cpu = float(raw_cpu) if raw_cpu is not None else 0.0

        raw_ram = device_metrics.get("ram")
        ram = float(raw_ram) if raw_ram is not None else 0.0

        temperature: Optional[float] = device_metrics.get("temperature")
        arch = str(device_metrics.get("architecture", "Unknown")).lower()

        connected = bool(network_metrics.get("connected", False))
        quality = str(network_metrics.get("quality", "Offline"))
        raw_latency = network_metrics.get("latency_ms")
        latency_ms = float(raw_latency) if raw_latency is not None else 0.0

        local_available = device_metrics.get("local_available")
        if local_available is None:
            local_available = _is_local_model_available()
        else:
            local_available = bool(local_available)

        # ── 2. DEVICE CONDITION: SUITABILITY SCORE (PRIMARY FACTOR) ───────
        # Scale: 0.0 to 100.0 (Higher = Device is healthy & suited for local edge execution)

        # A. Battery Health (0 to 25 pts)
        if battery >= 50.0:
            battery_score = 25.0
        elif battery >= 20.0:
            battery_score = 10.0 + (battery - 20.0) * 0.5  # 10 to 25 pts
        else:
            battery_score = 0.0  # <20% is constrained
            reasons.append(f"Low battery ({battery:.0f}%) creates power constraint for on-device inference.")

        # B. RAM Pressure (0 to 25 pts)
        if ram <= 60.0:
            ram_score = 25.0
        elif ram <= 85.0:
            ram_score = 25.0 - (ram - 60.0) * 0.8  # 5 to 25 pts
        else:
            ram_score = 0.0  # >85% high memory pressure
            reasons.append(f"High RAM pressure ({ram:.0f}%) risks memory thrashing on local execution.")

        # C. CPU Utilization (0 to 25 pts)
        if cpu <= 50.0:
            cpu_score = 25.0
        elif cpu <= 80.0:
            cpu_score = 25.0 - (cpu - 50.0) * 0.67  # 5 to 25 pts
        else:
            cpu_score = 0.0  # >80% high CPU load
            reasons.append(f"High CPU utilization ({cpu:.0f}%) limits local compute capacity.")

        # D. Thermal Condition (0 to 15 pts)
        if temperature is None or temperature <= 65.0:
            thermal_score = 15.0
            temp_str = f"{temperature:.1f}°C (Normal)" if temperature is not None else "Normal"
        elif temperature <= 78.0:
            thermal_score = 15.0 - (temperature - 65.0) * 0.77  # 5 to 15 pts
            temp_str = f"{temperature:.1f}°C (Elevated)"
        else:
            thermal_score = 0.0  # >78°C high temperature
            temp_str = f"{temperature:.1f}°C (High Thermal Load)"
            reasons.append(f"Elevated CPU temperature ({temperature:.1f}°C) warns against intense local computation.")

        # E. ARM Architecture Capability Boost (0 to 10 pts)
        if any(arm_kw in arch for arm_kw in ["arm64", "aarch64", "amd64", "x86_64"]):
            arch_score = 10.0
        else:
            arch_score = 5.0

        device_suitability_score = battery_score + ram_score + cpu_score + thermal_score + arch_score

        # Determine overall device health classification
        if device_suitability_score >= 65.0:
            device_condition = "Healthy"
        elif device_suitability_score >= 40.0:
            device_condition = "Moderate"
        else:
            device_condition = "Constrained"

        # ── 3. BASE SCORES DERIVED FROM DEVICE CONDITION ──────────────────
        # Device Condition forms the PRIMARY foundation:
        # A healthy device starts with a strong local preference.
        # A constrained device lowers local preference and favors cloud offloading.
        local_score = device_suitability_score * 1.0  # Range: 0.0 to 100.0
        cloud_score = (100.0 - device_suitability_score) * 0.85  # Range: 0.0 to 85.0

        if device_condition == "Healthy" and local_available:
            reasons.append(
                f"Device is Healthy (Suitability: {device_suitability_score:.0f}/100, Battery: {battery:.0f}%, RAM: {ram:.0f}%, CPU: {cpu:.0f}%, Temp: {temp_str}); preferring local Phi-3 execution."
            )
        elif device_condition == "Constrained":
            reasons.append(
                f"Device is Constrained under resource pressure (Suitability: {device_suitability_score:.0f}/100); cloud offloading is preferred."
            )

        # ── 4. SECONDARY FACTOR: NETWORK CONDITION ───────────────────────
        if not connected or quality == "Offline":
            cloud_score = -999.0
            local_score += 50.0
            reasons.append("Internet connection is unavailable; forcing local edge execution.")
        elif quality in {"Poor", "Weak"} or latency_ms >= 200.0:
            local_score += 25.0
            cloud_score -= 20.0
            reasons.append(f"High network latency ({latency_ms:.1f}ms) or weak connection favors local execution.")
        elif quality in {"Excellent", "Good"} and latency_ms > 0 and latency_ms < 80.0:
            cloud_score += 10.0  # Small secondary boost for stable connection

        # ── 5. SECONDARY FACTOR: WORKLOAD CHARACTERISTICS ─────────────────
        if complexity == "High" or estimated_tokens > 350:
            if connected and device_condition != "Healthy":
                cloud_score += 25.0
                reasons.append(f"High workload complexity ({estimated_tokens} tokens) on non-healthy device favors cloud LLM.")
            elif connected and device_condition == "Healthy" and estimated_tokens > 600:
                cloud_score += 25.0
                reasons.append(f"Extremely large context ({estimated_tokens} tokens) exceeds standard local window.")
        elif complexity == "Low" or task in {"Conversation", "General"}:
            local_score += 10.0

        # ── 6. HARD CONSTRAINT: PRIVACY REQUIREMENT ──────────────────────
        if privacy == "High":
            local_score += 200.0
            cloud_score = -999.0
            reasons.append("High privacy level requires on-device local execution.")
        elif privacy == "Medium":
            local_score += 15.0

        # ── 7. LOCAL AVAILABILITY GUARD ──────────────────────────────────
        if not local_available and connected:
            cloud_score += 500.0
            local_score = -999.0
            reasons.append("Local Ollama engine is unavailable; directing request to Cloud Gemini.")

        # ── 8. WINNER SELECTION & METRICS ASSEMBLY ───────────────────────
        if connected and cloud_score > local_score:
            selected_model = GEMINI_CLOUD_MODEL.name
            winning_score = cloud_score
            margin = cloud_score - max(0.0, local_score)
        else:
            selected_model = OLLAMA_LOCAL_MODEL.name
            winning_score = local_score
            margin = local_score - max(0.0, cloud_score)

        confidence = int(min(99, max(65, 70 + margin * 0.35)))

        if selected_model == OLLAMA_LOCAL_MODEL.name:
            est_sec = round(max(0.4, 0.5 + (estimated_tokens or 40) * 0.003), 2)
        else:
            lat_base = (latency_ms / 1000.0) if latency_ms > 0 else 0.15
            est_sec = round(max(0.5, 0.35 + lat_base + (estimated_tokens or 40) * 0.0015), 2)

        device_summary = {
            "condition": device_condition,
            "suitability_score": round(device_suitability_score, 1),
            "battery": f"{battery:.0f}%",
            "ram": f"{ram:.0f}%",
            "cpu": f"{cpu:.0f}%",
            "temperature": temp_str,
        }

        network_summary = {
            "status": "Connected" if connected else "Offline",
            "quality": quality,
            "latency_ms": f"{latency_ms:.1f} ms" if latency_ms > 0 else "N/A",
        }

        workload_summary = {
            "task": task,
            "complexity": complexity,
            "privacy": privacy,
            "estimated_tokens": estimated_tokens,
        }

        return {
            "selected_model": selected_model,
            "confidence": confidence,
            "score": int(winning_score),
            "device_suitability_score": round(device_suitability_score, 1),
            "estimated_latency": f"{est_sec} s",
            "reasons": reasons[:3],
            "device_summary": device_summary,
            "network_summary": network_summary,
            "workload_summary": workload_summary,
        }
