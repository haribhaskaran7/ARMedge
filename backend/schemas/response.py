from typing import List, Optional

from pydantic import BaseModel, Field


class DeviceSchema(BaseModel):
    battery: Optional[float] = Field(None, description="Battery percentage level (0-100)")
    charging_status: Optional[str] = Field(None, description="Battery charging status")
    cpu: float = Field(..., description="CPU utilization percentage")
    ram: float = Field(..., description="RAM utilization percentage")
    available_ram_mb: Optional[float] = Field(None, description="Available memory in MB")
    total_ram_mb: Optional[float] = Field(None, description="Total system memory in MB")
    temperature: Optional[float] = Field(None, description="CPU temperature in Celsius")
    os: str = Field(..., description="Target operating system")
    architecture: str = Field(..., description="Processor architecture type")


class NetworkSchema(BaseModel):
    status: str = Field(..., description="Network state ('Connected' or 'Offline')")
    quality: str = Field(..., description="Connection classification quality ('Offline', 'Poor', 'Good', 'Excellent')")
    latency_ms: float = Field(..., description="Average latency roundtrip time to public DNS")
    packet_loss: Optional[float] = Field(None, description="Packet loss percentage")



class AnalysisSchema(BaseModel):
    task: str = Field(..., description="Determined task category")
    complexity: str = Field(..., description="Estimated task complexity level")
    privacy: str = Field(..., description="Inferred data sensitivity level")
    estimated_tokens: int = Field(..., description="Estimated token volume for the request")


class RuntimeSchema(BaseModel):
    selected_model: str = Field(..., description="The model chosen by the orchestrator decision engine")
    confidence: int = Field(..., description="Confidence level in the decision (0-100)")
    score: int = Field(..., description="Weighted scoring output")
    estimated_latency: str = Field(..., description="Estimated runtime latency for the selected model")
    execution: str = Field(..., description="Execution location (Local or Cloud)")
    reasons: List[str] = Field(..., description="Explicit criteria justification for the selection")


class DiagnosticsSchema(BaseModel):
    analysis_latency_ms: float = Field(..., description="Time taken to classify the request")
    device_read_latency_ms: float = Field(..., description="Time taken to fetch telemetry")
    network_check_latency_ms: float = Field(..., description="Time taken to verify network status")
    routing_latency_ms: float = Field(..., description="Time taken to run routing rules")
    provider_latency_ms: Optional[float] = Field(None, description="Time taken for model provider execution")
    total_latency_ms: float = Field(..., description="Total pipeline execution duration")


class AnalyzeResponse(BaseModel):
    task: str = Field(..., description="Determined type of task")
    complexity: str = Field(..., description="Estimated task complexity level ('Low', 'Medium', 'High')")
    privacy: str = Field(..., description="Inferred data sensitivity level ('Low', 'Medium', 'High')")
    analysis: AnalysisSchema
    device: DeviceSchema
    network: NetworkSchema
    runtime: RuntimeSchema
    diagnostics: DiagnosticsSchema
    response: str = Field(..., description="The generated Markdown response from the routed execution model")
    followup_questions: Optional[List[str]] = Field(default_factory=list, description="Contextual follow-up questions")


