from sqlalchemy import Column, Integer, String, DateTime, func
from sqlalchemy.orm import relationship
from backend.models.base import Base

class Camera(Base):
    __tablename__ = "cameras"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    name = Column(String(100), nullable=False)
    location = Column(String(255), nullable=True)
    stream_url = Column(String(500), nullable=False)
    status = Column(String(50), default="active", nullable=False) # e.g. active, inactive, error
    created_at = Column(DateTime, server_default=func.now(), nullable=False)

    # Relationship to Incidents
    incidents = relationship("Incident", back_populates="camera", cascade="all, delete-orphan")
