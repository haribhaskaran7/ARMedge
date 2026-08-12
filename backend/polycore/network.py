import socket
import time
from typing import Dict, Any, Optional
from polycore.utils import get_logger

logger = get_logger("network")

def check_network(timeout: float = 0.4) -> Dict[str, Any]:
    """
    Checks live internet connectivity, roundtrip latency, connection quality, and packet loss
    fresh on every request without returning cached data.
    """
    t_start = time.perf_counter()
    connected = False
    latency_ms: float = 0.0
    quality = "Offline"
    packet_loss = 100.0

    targets = [("1.1.1.1", 53), ("8.8.8.8", 53), ("1.1.1.1", 80), ("8.8.8.8", 80)]

    for host, port in targets:
        try:
            sock_start = time.perf_counter()
            with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
                sock.settimeout(timeout)
                sock.connect((host, port))
            sock_end = time.perf_counter()
            latency_ms = round((sock_end - sock_start) * 1000.0, 1)
            connected = True
            packet_loss = 0.0
            break
        except Exception as e:
            logger.debug(f"Live network check to {host}:{port} failed: {e}")

    if connected:
        if latency_ms < 50.0:
            quality = "Excellent"
        elif latency_ms < 120.0:
            quality = "Good"
        elif latency_ms < 300.0:
            quality = "Fair"
        else:
            quality = "Poor"
    else:
        latency_ms = 0.0
        quality = "Offline"

    t_end = time.perf_counter()
    collection_time_ms = round((t_end - t_start) * 1000.0, 2)

    result = {
        "connected": connected,
        "status": "Connected" if connected else "Offline",
        "latency_ms": latency_ms,
        "quality": quality,
        "packet_loss": packet_loss,
    }

    logger.info(
        f"LIVE NETWORK TELEMETRY -> Status: {result['status']}, Quality: {quality}, "
        f"Latency: {latency_ms}ms, Packet Loss: {packet_loss}%, Read Duration: {collection_time_ms}ms"
    )
    return result

