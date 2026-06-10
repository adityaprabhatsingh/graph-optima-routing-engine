from typing import Dict, List, Any
from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models.camera import Camera
from backend.models.incident import Incident
from backend.schemas import AnalyticsSummary, HeatmapData
from backend.utils.security import require_viewer

router = APIRouter(prefix="/analytics", tags=["Analytics"])

@router.get("/summary", response_model=AnalyticsSummary, dependencies=[Depends(require_viewer)])
async def get_analytics_summary(db: Session = Depends(get_db)):
    """Fetch incident count summary grouped by type, severity, and camera channel (viewer & admin privilege)."""
    # 1. Total count
    total_incidents = db.query(func.count(Incident.id)).scalar() or 0
    
    # 2. Count by Incident Type
    type_query = db.query(Incident.type, func.count(Incident.id)).group_by(Incident.type).all()
    by_type = {t: count for t, count in type_query}
    
    # 3. Count by Severity
    severity_query = db.query(Incident.severity, func.count(Incident.id)).group_by(Incident.severity).all()
    by_severity = {s: count for s, count in severity_query}
    
    # 4. Count by Camera Name
    camera_query = (
        db.query(Camera.name, func.count(Incident.id))
        .join(Incident, Camera.id == Incident.camera_id)
        .group_by(Camera.name)
        .all()
    )
    by_camera = {name: count for name, count in camera_query}
    
    # Fill in defaults if no records are found
    for default_type in ["intrusion", "loitering", "crowd_spike", "forbidden_object"]:
        if default_type not in by_type:
            by_type[default_type] = 0
            
    for default_sev in ["low", "medium", "high", "critical"]:
        if default_sev not in by_severity:
            by_severity[default_sev] = 0
            
    return {
        "total_incidents": total_incidents,
        "by_type": by_type,
        "by_severity": by_severity,
        "by_camera": by_camera
    }

@router.get("/heatmap", response_model=HeatmapData, dependencies=[Depends(require_viewer)])
async def get_analytics_heatmap(db: Session = Depends(get_db)):
    """Get activity frequency grouped by hour of the day and location zone (viewer & admin privilege)."""
    # Query timestamps and camera locations
    incidents = (
        db.query(Incident.timestamp, Camera.location)
        .join(Camera, Incident.camera_id == Camera.id)
        .all()
    )
    
    # Initialize hour dictionary (0-23)
    hour_counts = {h: 0 for h in range(24)}
    zone_counts = {}
    
    # Aggregate data in python to maintain cross-database compatibility (SQLite / Postgres)
    for timestamp, location in incidents:
        # Increment hour count
        hour_counts[timestamp.hour] += 1
        
        # Increment location zone count
        zone = location or "General Zone"
        zone_counts[zone] = zone_counts.get(zone, 0) + 1
        
    by_hour = [{"hour": hour, "count": count} for hour, count in sorted(hour_counts.items())]
    by_zone = [{"zone": zone, "count": count} for zone, count in sorted(zone_counts.items(), key=lambda x: x[1], reverse=True)]
    
    return {
        "by_hour": by_hour,
        "by_zone": by_zone
    }
