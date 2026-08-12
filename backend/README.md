# ARM-Edge Backend Service

FastAPI Orchestration Engine & PolyCore Runtime for Edge AI Routing.

---

## Startup Command

```bash
cd backend
python app.py
```

Server runs on `http://localhost:8000`.

---

## Health Checks & API Endpoints

- `GET /health`: Health check endpoint.
- `GET /api/v1/demo/health`: Hackathon Demo Health Check endpoint.
- `GET /api/v1/models`: List AI model availability.
- `GET /api/v1/device`: Live device hardware telemetry.
- `GET /api/v1/network`: Live network status & ping latency.
- `POST /api/v1/chat`: Execution pipeline endpoint.
- `POST /api/v1/chat/stream`: SSE token streaming endpoint.
- `POST /api/v1/benchmark`: Controlled side-by-side benchmark (Local vs Cloud).
- `POST /api/v1/demo/simulate`: Scenario simulation mode (Scenarios 1-6).

---

## Testing

```bash
python -m pytest tests -v
```
