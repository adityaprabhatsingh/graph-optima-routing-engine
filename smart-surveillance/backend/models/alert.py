from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, func
from sqlalchemy.orm import relationship
from backend.models.base import Base

class Alert(Base):
    __tablename__ = "alerts"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    incident_id = Column(Integer, ForeignKey("incidents.id", ondelete="CASCADE"), nullable=False)
    sent_to = Column(String(255), nullable=False)
    method = Column(String(50), nullable=False)  # email, sms
    sent_at = Column(DateTime, server_default=func.now(), nullable=False)

    # Relationships
    incident = relationship("Incident", back_populates="alerts")
