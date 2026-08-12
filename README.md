# ARM-Edge: Intelligent On-Device vs Cloud AI Runtime Orchestration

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

## 7. Benchmarking & Demo Scenarios

### Benchmark Mode (`POST /api/v1/benchmark`)
Runs the same prompt through both execution paths side-by-side, recording actual measured latencies and metrics:
- Latency (ms)
- Network rtt (ms)
- Battery state
- Execution type (`Local` vs `Cloud`)
- Cost (`On-Device` vs `Cloud API`)

### Scenario Simulation Mode (`POST /api/v1/demo/simulate`)
Simulates 6 controlled demonstration conditions without altering live hardware:
1. **Scenario 1**: Simple prompt + good resources
2. **Scenario 2**: Complex coding prompt
3. **Scenario 3**: Poor network (350ms latency)
4. **Scenario 4**: Offline mode
5. **Scenario 5**: Low battery condition (<20%)
6. **Scenario 6**: High RAM utilization (>85%)

*All simulated scenario data is prominently tagged with `[DEMO / SIMULATION MODE]`.*

---

## 8. Known Limitations

1. **Hardware Temperature**: `psutil.sensors_temperatures()` is unsupported on Windows desktop platforms without vendor WMI drivers. The dashboard safely displays `N/A`.
2. **Energy Measurement**: Precise milliwatt battery consumption is hardware-restricted on desktop AC power. The system reports `Energy measurement: Not available on this device` per specification.

---

## 9. Quickstart & Startup Commands

### Prerequisites
- Python 3.10+
- Node.js 18+
- (Optional) Ollama with `phi3` model installed: `ollama pull phi3`
- (Optional) Gemini API Key set in `backend/.env`: `GEMINI_API_KEY=your_key_here`

### Backend Startup Command
```bash
cd backend
python app.py
```
*(Runs on `http://localhost:8000`)*

### Frontend Startup Command
```bash
cd frontend
npm run dev
```
*(Runs on `http://localhost:5173`)*

---

## 10. Automated Testing

```bash
cd backend
python -m pytest tests -v
```
