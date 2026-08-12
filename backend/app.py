import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from api.routes import router as api_router
from core.config import settings
from polycore.utils import get_logger

logger = get_logger("app_root")

app = FastAPI(
    title=settings.app_name,
    description="Intelligent PolyCore Runtime routing backend for edge AI orchestration.",
    version=settings.app_version,
)

# Environment-variable-driven CORS origins
allowed_origins_env = os.getenv("ALLOWED_ORIGINS")
if allowed_origins_env:
    allowed_origins = [origin.strip() for origin in allowed_origins_env.split(",") if origin.strip()]
else:
    allowed_origins = [
        "http://localhost",
        "http://localhost:80",
        "http://localhost:3000",
        "http://localhost:8000",
        "http://127.0.0.1",
        "http://127.0.0.1:80",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:8000",
    ]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix="/api/v1", tags=["PolyCore Orchestration"])


@app.get("/")
def read_root():
    """Root status check."""
    return {
        "status": "online",
        "orchestrator": "PolyCore Runtime Engine",
        "version": settings.app_version,
    }


@app.get("/health")
def health_check():
    """Service health check endpoint."""
    return {"status": "healthy", "service": settings.app_name}


if __name__ == "__main__":
    import uvicorn

    logger.info("Starting ARM-Edge Backend Service...")
    uvicorn.run("app:app", host=settings.host, port=settings.port)


