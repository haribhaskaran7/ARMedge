import time
import platform
import psutil
from typing import Dict, Any, Optional
from polycore.utils import get_logger

logger = get_logger("device")

# Initialize psutil CPU times baseline at module load
try:
    psutil.cpu_percent(interval=None)
except Exception:
    pass


def get_device_metrics() -> Dict[str, Any]:
    """
    Reads live hardware diagnostics (battery, charging status, CPU, RAM, available memory,
    temperature, OS, architecture, processor, CPU cores) fresh on every request without caching.
    """
    t_start = time.perf_counter()

    # 1. OS, Architecture, and CPU Hardware Info
    system_os = platform.system()
    arch = platform.machine()
    processor = platform.processor() or "Unknown Processor"

    cpu_cores_logical = psutil.cpu_count(logical=True) or 1
    cpu_cores_physical = psutil.cpu_count(logical=False) or cpu_cores_logical
    is_arm64 = arch.lower() in ["arm64", "aarch64"]

    # 2. Live Battery Percentage & Charging Status
    battery_pct: Optional[float] = None
    charging_status: Optional[str] = None
    try:
        battery = psutil.sensors_battery()
        if battery is not None:
            battery_pct = round(float(battery.percent), 1)
            charging_status = "Plugged In" if battery.power_plugged else "Discharging"
        else:
            battery_pct = 100.0
            charging_status = "AC Powered"
    except Exception as e:
        logger.warning(f"Error reading live battery status: {e}")
        battery_pct = 100.0
        charging_status = "Unknown"

    # 3. Live CPU Usage
    cpu_pct = 0.0
    try:
        cpu_pct = psutil.cpu_percent(interval=None)
        cpu_pct = round(float(cpu_pct), 1)
    except Exception as e:
        logger.warning(f"Error reading live CPU percentage: {e}")
        cpu_pct = 0.0

    # 4. Live RAM Usage
    ram_pct = 0.0
    available_ram_mb = 0.0
    total_ram_mb = 0.0
    try:
        ram_info = psutil.virtual_memory()
        ram_pct = round(ram_info.percent, 1)
        available_ram_mb = round(ram_info.available / (1024 * 1024), 1)
        total_ram_mb = round(ram_info.total / (1024 * 1024), 1)
    except Exception as e:
        logger.warning(f"Error reading live RAM metrics: {e}")

    # 5. Live CPU Temperature
    temperature: Optional[float] = None
    try:
        if hasattr(psutil, "sensors_temperatures"):
            temps = psutil.sensors_temperatures()
            if temps:
                for sensor_name, entries in temps.items():
                    if entries:
                        temperature = round(entries[0].current, 1)
                        break
    except Exception as e:
        logger.debug(f"Sensors temperatures unsupported: {e}")

    t_end = time.perf_counter()
    collection_time_ms = round((t_end - t_start) * 1000.0, 2)

    metrics = {
        "battery": battery_pct,
        "charging_status": charging_status,
        "cpu": cpu_pct,
        "ram": ram_pct,
        "available_ram_mb": available_ram_mb,
        "total_ram_mb": total_ram_mb,
        "temperature": temperature,
        "os": system_os,
        "architecture": arch,
        "processor": processor,
        "cpu_cores_logical": cpu_cores_logical,
        "cpu_cores_physical": cpu_cores_physical,
        "is_arm64": is_arm64,
    }

    logger.info(
        f"LIVE DEVICE TELEMETRY -> Battery: {battery_pct}% ({charging_status}), CPU: {cpu_pct}%, RAM: {ram_pct}% "
        f"({available_ram_mb} MB available / {total_ram_mb} MB total), Temp: {temperature if temperature is not None else 'null'}, "
        f"OS: {system_os} ({arch}, ARM64={is_arm64}), Cores: {cpu_cores_physical}P/{cpu_cores_logical}L, Read Duration: {collection_time_ms}ms"
    )
    return metrics
