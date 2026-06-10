from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, func
from sqlalchemy.orm import relationship
from backend.models.base import Base

class Incident(Base):
    __tablename__ = "incidents"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    camera_id = Column(Integer, ForeignKey("cameras.id", ondelete="CASCADE"), nullable=False)
    type = Column(String(100), nullable=False)  # intrusion, loitering, crowd_spike, forbidden_object
    severity = Column(String(50), nullable=False)  # low, medium, high, critical
    snapshot_path = Column(String(500), nullable=True)
    description = Column(String(1000), nullable=True)
    timestamp = Column(DateTime, server_default=func.now(), nullable=False)

    # Relationships
    camera = relationship("Camera", back_populates="incidents")
    detections = relationship("Detection", back_populates="incident", cascade="all, delete-orphan")
    alerts = relationship("Alert", back_populates="incident", cascade="all, delete-orphan")
