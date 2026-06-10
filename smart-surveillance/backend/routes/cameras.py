from typing import List
from fastapi import APIRouter, Depends, status, HTTPException
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models.camera import Camera
from backend.schemas import CameraCreate, CameraOut
from backend.utils.security import require_admin, require_viewer

router = APIRouter(prefix="/cameras", tags=["Cameras"])

@router.get("", response_model=List[CameraOut], dependencies=[Depends(require_viewer)])
async def list_cameras(db: Session = Depends(get_db)):
    """List all surveillance cameras (accessible to viewers and admins)."""
    return db.query(Camera).order_by(Camera.created_at.desc()).all()

@router.post("", response_model=CameraOut, status_code=status.HTTP_201_CREATED, dependencies=[Depends(require_admin)])
async def add_camera(camera_data: CameraCreate, db: Session = Depends(get_db)):
    """Register a new surveillance camera channel (admin privilege only)."""
    # Check if stream URL is already registered
    existing = db.query(Camera).filter(Camera.stream_url == camera_data.stream_url).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Surveillance stream URL is already registered."
        )
    
    new_camera = Camera(
        name=camera_data.name,
        location=camera_data.location,
        stream_url=camera_data.stream_url,
        status="active"
    )
    db.add(new_camera)
    db.commit()
    db.refresh(new_camera)
    
    # Dynamically spin up the background CV stream processor thread
    try:
        from backend.main import start_processor_for_camera
        start_processor_for_camera(new_camera.id, new_camera.stream_url)
    except Exception as e:
        print(f"Warning: Failed to auto-start stream thread for camera {new_camera.id}. Error: {e}")
        
    return new_camera

