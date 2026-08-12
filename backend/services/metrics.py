from typing import Any, Dict
from polycore.device import get_device_metrics
from polycore.network import check_network
from polycore.utils import get_logger

logger = get_logger("metrics_service")


class TelemetryService:
    """
    Live Telemetry Service that reads fresh device and network metrics
    on every single request without returning stale cached values.
    """

    def get_device_telemetry(self) -> Dict[str, Any]:
        """Reads fresh device metrics live on every request."""
        logger.info("Fetching fresh live device telemetry...")
        return get_device_metrics()

    def get_network_telemetry(self) -> Dict[str, Any]:
        """Reads fresh network metrics live on every request."""
        logger.info("Fetching fresh live network telemetry...")
        return check_network()


# Global live telemetry service instance (no caching)
telemetry_service = TelemetryService()
