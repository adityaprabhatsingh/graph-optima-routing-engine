import os
from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload

from backend.database import get_db
from backend.models.incident import Incident
from backend.schemas import IncidentDetailOut, IncidentOut
from backend.utils.security import require_admin, require_viewer

router = APIRouter(prefix="/incidents", tags=["Incidents"])

@router.get("", response_model=List[IncidentOut], dependencies=[Depends(require_viewer)])
async def list_incidents(
    camera_id: Optional[int] = Query(None, description="Filter incidents by camera ID"),
    severity: Optional[str] = Query(None, description="Filter incidents by severity (low, medium, high, critical)"),
    start_date: Optional[datetime] = Query(None, description="Filter incidents after this timestamp"),
    end_date: Optional[datetime] = Query(None, description="Filter incidents before this timestamp"),
    limit: int = Query(50, ge=1, le=100, description="Pagination limit"),
    offset: int = Query(0, ge=0, description="Pagination offset"),
    db: Session = Depends(get_db)
):
    """List and filter security incidents (viewer & admin privilege)."""
    query = db.query(Incident)
    
    if camera_id is not None:
        query = query.filter(Incident.camera_id == camera_id)
        
    if severity is not None:
        query = query.filter(Incident.severity == severity)
        
    if start_date is not None:
        query = query.filter(Incident.timestamp >= start_date)
        
    if end_date is not None:
        query = query.filter(Incident.timestamp <= end_date)
        
    return query.order_by(Incident.timestamp.desc()).limit(limit).offset(offset).all()

@router.get("/{id}", response_model=IncidentDetailOut, dependencies=[Depends(require_viewer)])
async def get_incident_detail(id: int, db: Session = Depends(get_db)):
    """Retrieve details of a single incident including nested camera info and object detections."""
    incident = (
        db.query(Incident)
        .options(joinedload(Incident.camera), joinedload(Incident.detections))
        .filter(Incident.id == id)
        .first()
    )
    
    if not incident:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Security incident with ID {id} not found."
        )
        
    return incident

@router.delete("/{id}", dependencies=[Depends(require_admin)])
async def delete_incident(id: int, db: Session = Depends(get_db)):
    """Delete a logged incident and clean up its physical snapshot file (admin only)."""
    incident = db.query(Incident).filter(Incident.id == id).first()
    
    if not incident:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Security incident with ID {id} not found."
        )
        
    # Delete the snapshot file if it exists
    if incident.snapshot_path:
        # Determine the paths where it might be stored
        # Typically saved inside smart-surveillance/backend/static/snapshots/
        # Or standard /app/static/snapshots/ inside Docker.
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        # Standard relative path in db is "/static/snapshots/abc.jpg" or "static/snapshots/abc.jpg"
        clean_path = incident.snapshot_path.lstrip("/")
        file_path = os.path.join(base_dir, clean_path)
        
        try:
            if os.path.exists(file_path):
                os.remove(file_path)
        except Exception as e:
            # Log issue but don't block DB deletion
            print(f"Warning: Could not remove file {file_path}. Error: {e}")
            
    db.delete(incident)
    db.commit()
    return {"status": "success", "message": f"Incident ID {id} and associated snapshots deleted successfully."}
