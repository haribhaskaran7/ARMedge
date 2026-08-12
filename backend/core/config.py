from dataclasses import dataclass
from typing import Optional


@dataclass(frozen=True)
class Settings:
    app_name: str = "ARM-Edge"
    app_version: str = "1.0.0"
    debug: bool = False
    host: str = "0.0.0.0"
    port: int = 8000
    log_level: str = "INFO"
    network_timeout_seconds: float = 1.0
    default_battery_fallback: float = 68.0
    default_cpu_fallback: float = 32.0
    default_ram_fallback: float = 48.0


settings = Settings()
