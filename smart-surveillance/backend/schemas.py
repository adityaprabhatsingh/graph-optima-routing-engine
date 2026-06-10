from datetime import datetime
from typing import List, Dict, Any, Optional
from pydantic import BaseModel, EmailStr, Field, ConfigDict

# --- User & Auth Schemas ---
class LoginRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=100)
    password: str = Field(..., min_length=6)

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"

class UserOut(BaseModel):
    id: int
    username: str
    email: EmailStr
    role: str

    model_config = ConfigDict(from_attributes=True)

# --- Camera Schemas ---
class CameraCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    location: Optional[str] = Field(None, max_length=255)
    stream_url: str = Field(..., min_length=5, max_length=500)

class CameraOut(BaseModel):
    id: int
    name: str
    location: Optional[str]
    stream_url: str
    status: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

# --- Detection & Incident Schemas ---
class DetectionOut(BaseModel):
    id: int
    incident_id: int
    label: str
    confidence: float
    bbox_coords: Any # JSON field (list or dict)
    frame_timestamp: datetime

    model_config = ConfigDict(from_attributes=True)

class IncidentOut(BaseModel):
    id: int
    camera_id: int
    type: str
    severity: str
    snapshot_path: Optional[str]
    description: Optional[str]
    timestamp: datetime

    model_config = ConfigDict(from_attributes=True)

class IncidentDetailOut(IncidentOut):
    detections: List[DetectionOut] = []
    camera: Optional[CameraOut] = None

    model_config = ConfigDict(from_attributes=True)

# --- Analytics Schemas ---
class AnalyticsSummary(BaseModel):
    total_incidents: int
    by_type: Dict[str, int]
    by_severity: Dict[str, int]
    by_camera: Dict[str, int]

class HeatmapData(BaseModel):
    by_hour: List[Dict[str, Any]] # e.g. [{"hour": 0, "count": 2}, ...]
    by_zone: List[Dict[str, Any]] # e.g. [{"zone": "Lobby", "count": 5}, ...]
