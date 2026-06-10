from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, JSON, func
from sqlalchemy.orm import relationship
from backend.models.base import Base

class Detection(Base):
    __tablename__ = "detections"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    incident_id = Column(Integer, ForeignKey("incidents.id", ondelete="CASCADE"), nullable=False)
    label = Column(String(100), nullable=False)  # person, backpack, vehicle, weapon
    confidence = Column(Float, nullable=False)
    bbox_coords = Column(JSON, nullable=False)  # Stores coordinates, e.g., {"x_min": 100, "y_min": 150, "x_max": 200, "y_max": 250} or a list [x_min, y_min, x_max, y_max]
    frame_timestamp = Column(DateTime, server_default=func.now(), nullable=False)

    # Relationships
    incident = relationship("Incident", back_populates="detections")
