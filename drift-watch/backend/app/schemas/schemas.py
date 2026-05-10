from pydantic import BaseModel, ConfigDict, Field
from uuid import UUID
from datetime import datetime
from typing import Optional, List, Dict, Any

class ModelBase(BaseModel):
    name: str
    version: str = "1.0.0"
    description: Optional[str] = None

class ModelCreate(ModelBase):
    pass

class ModelResponse(ModelBase):
    id: UUID
    is_active: bool
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)

class MetricBase(BaseModel):
    accuracy: float
    precision: float
    recall: float
    f1_score: float
    sample_count: int = 0

class MetricIngest(MetricBase):
    model_id: UUID

class MetricResponse(MetricBase):
    id: UUID
    model_id: UUID
    recorded_at: datetime
    model_config = ConfigDict(from_attributes=True)

class DriftRequest(BaseModel):
    model_id: UUID
    feature_name: str
    training_data: List[float] = Field(..., min_items=30)
    live_data: List[float] = Field(..., min_items=30)

class DriftResponse(BaseModel):
    ks_statistic: float
    ks_pvalue: float
    psi_score: float
    drift_score: float
    drift_detected: bool
    severity: str
    data_points: int
    model_config = ConfigDict(from_attributes=True)

class AlertResponse(BaseModel):
    id: UUID
    model_id: UUID
    alert_type: str
    severity: str
    message: str
    metadata_json: Dict[str, Any] = Field(alias="metadata")
    resolved: bool
    triggered_at: datetime
    resolved_at: Optional[datetime] = None
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

class HealthResponse(BaseModel):
    status: str
    timestamp: float
    version: str
    environment: str
