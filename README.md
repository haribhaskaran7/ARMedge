# ARMedge — Adaptive AI inference orchestration for ARM/Snapdragon edge devices

ARM-Edge is an edge-to-cloud AI runtime orchestration engine designed to optimize model dispatching between local on-device models (Ollama / Phi-3) and cloud AI providers (Google Gemini) based on live hardware telemetry, network quality, privacy constraints, and prompt complexity.

---

## 1. Project Overview

Modern edge devices operate under strict latency, thermal, battery, and memory constraints. ARM-Edge introduces an intelligent routing layer (`PolyCore Runtime`) that evaluates 11 real-time telemetry parameters before every request to decide whether to execute inference locally on-device or offload it to the cloud.

---

## 2. System Architecture

```
                               ┌───────────────────────────┐
                               │    ARM-Edge Dashboard     │
                               │  (Datadog/Grafana Style)  │
                               └─────────────┬─────────────┘
                                             │ HTTP / SSE
                                             ▼
                               ┌───────────────────────────┐
                               │      FastAPI Backend      │
                               │        (/api/v1)          │
                               └─────────────┬─────────────┘
                                             │
             ┌───────────────────────────────┼───────────────────────────────┐
             ▼                               ▼                               ▼
  ┌─────────────────────┐         ┌─────────────────────┐         ┌─────────────────────┐
  │  Device Telemetry   │         │  Network Telemetry  │         │   Prompt Analyzer   │
  │ (CPU, RAM, Battery) │         │ (Latency, Quality)  │         │(Complexity, Privacy)│
  └──────────┬──────────┘         └──────────┬──────────┘         └──────────┬──────────┘
             │                               │                               │
             └───────────────────────────────┼───────────────────────────────┘
                                             ▼
                               ┌───────────────────────────┐
                               │    PolyCore Router        │
                               │  (Weighted Scoring 65-99%)│
                               └─────────────┬─────────────┘
                                             │
                       ┌─────────────────────┴─────────────────────┐
                       ▼                                           ▼
         ┌───────────────────────────┐               ┌───────────────────────────┐
         │     Ollama (Local)        │               │      Gemini (Cloud)      │
         │   (phi3 / On-Device)      │               │   (gemini-2.0-flash)      │
         └───────────────────────────┘               └───────────────────────────┘
```

---

## 3. AI Models Configured

- **Local Model**: `Ollama (Local)` using `phi3` (3.8B parameter model).
  - *Priority*: High for privacy, offline, low battery (<20%), or poor network.
  - *Memory Requirement*: ~2.4 GB VRAM/RAM.
  - *Privacy Score*: 95/100 (On-device data boundary).
- **Cloud Model**: `Gemini (Cloud)` using `gemini-2.0-flash`.
  - *Priority*: High for complex reasoning, multi-step coding, large context windows (>400 chars / 200 tokens).
  - *Offloaded Processing*: Zero on-device CPU load.

---

## 4. Routing Decision Policy

The `ScoringEngine` evaluates 11 parameters deterministically:
1. **Task Classification**: `Coding`, `Reasoning`, `Math`, `Summarization`, `Translation`, `Conversation`, `General`.
2. **Prompt Complexity**: `High`, `Medium`, `Low` (derived via keyword markers & self-attention entropy).
3. **Prompt Length & Token Estimate**: Character count & estimated token payload.
4. **Privacy Level**: `High` (forces local execution), `Medium`, `Low`.
5. **Battery Threshold**: Below 20% prefers lightweight local execution to prevent battery drain.
6. **RAM & CPU Load**: High utilization (>80% CPU / >85% RAM) favors cloud offloading.
7. **Temperature**: Monitored if available; handles `N/A` gracefully without failing routing.
8. **Network Quality & Latency**: `Offline` or poor quality (>200ms) forces local execution via Ollama.

---

## 5. Telemetry & Hardware Readiness

- **Real-Time Sampling**: CPU (`psutil`), RAM (`virtual_memory`), Battery (`sensors_battery`), Network (`socket.connect` ping to `1.1.1.1:53`).
- **Temperature Handling**: Hardware-dependent. Displays real °C when hardware sensors exist; displays `N/A` on unsupported platforms.
- **ARM Readiness**: Automatically detects OS and CPU architecture (`AMD64`, `ARM64`/`aarch64`). Displays `"ARM64 Ready Engine"` status badge.

---

## 6. Local & Cloud Execution & Fallback Strategy

- **Ollama Fallback**: If Ollama is unreachable or times out (45s), requests automatically fall back to Gemini Cloud.
- **Gemini Fallback**: If Gemini fails or times out (30s) or offline, requests automatically fall back to Ollama Local.
- **Both Unavailable**: Gracefully returns a structured user-facing status message without exposing stack traces.

---

## 7. Production Deployment (Docker & Nginx)

```bash
# 1. Set runtime secrets
export GEMINI_API_KEY="your_gemini_api_key_here"

# 2. Build and run services
docker compose up --build -d

# 3. Health check
curl http://localhost/api/v1/health
```

---

## 8. Automated Testing

```bash
cd backend
python -m pytest tests -v
```
