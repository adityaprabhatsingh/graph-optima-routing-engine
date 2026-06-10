import os
import sys

# Ensure the root of smart-surveillance is in the python path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from backend.database import SessionLocal
from backend.models.user import User
from backend.models.camera import Camera
from backend.models.incident import Incident
from backend.models.detection import Detection
from backend.models.alert import Alert

import bcrypt

def hash_password(password: str) -> str:
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")


def seed_database():
    db = SessionLocal()
    try:
        # Clear existing data to allow repeated seeding
        db.query(Alert).delete()
        db.query(Detection).delete()
        db.query(Incident).delete()
        db.query(Camera).delete()
        db.query(User).delete()
        db.commit()
        print("Existing database data cleared.")

        # 1. Create Default Users
        admin_user = User(
            username="admin",
            email="admin@security.platform",
            hashed_password=hash_password("admin123"),
            role="admin"
        )
        viewer_user = User(
            username="viewer",
            email="viewer@security.platform",
            hashed_password=hash_password("viewer123"),
            role="viewer"
        )
        db.add_all([admin_user, viewer_user])
        db.commit()
        print(f"Seeded users: admin (role: admin), viewer (role: viewer)")

        # 2. Create Cameras
        cam_entrance = Camera(
            name="Main Entrance Lobby",
            location="Building A - Entrance",
            stream_url="rtsp://demo-stream:554/entrance",
            status="active"
        )
        cam_loading = Camera(
            name="Loading Dock Gate",
            location="Zone B - Restricted Area",
            stream_url="rtsp://demo-stream:554/loading_dock",
            status="active"
        )
        cam_parking = Camera(
            name="North Parking Lot",
            location="Outdoor - Section C",
            stream_url="rtsp://demo-stream:554/parking",
            status="active"
        )
        db.add_all([cam_entrance, cam_loading, cam_parking])
        db.commit()
        print(f"Seeded cameras: ID {cam_entrance.id} ({cam_entrance.name}), ID {cam_loading.id} ({cam_loading.name}), ID {cam_parking.id} ({cam_parking.name})")

        # 3. Create Incidents, Detections, and Alerts
        # Incident A: Crowd Spike at Main Entrance Lobby
        inc_crowd = Incident(
            camera_id=cam_entrance.id,
            type="crowd_spike",
            severity="medium",
            snapshot_path="/static/snapshots/crowd_entrance_001.jpg",
            description="Crowd density threshold exceeded: 6 persons detected in lobby zone.",
        )
        db.add(inc_crowd)
        db.commit()

        # Detections for Incident A
        detections_a = [
            Detection(incident_id=inc_crowd.id, label="person", confidence=0.92, bbox_coords={"box": [110, 200, 190, 420]}),
            Detection(incident_id=inc_crowd.id, label="person", confidence=0.88, bbox_coords={"box": [150, 180, 220, 400]}),
            Detection(incident_id=inc_crowd.id, label="person", confidence=0.85, bbox_coords={"box": [210, 220, 280, 440]}),
            Detection(incident_id=inc_crowd.id, label="person", confidence=0.94, bbox_coords={"box": [300, 190, 360, 410]}),
            Detection(incident_id=inc_crowd.id, label="person", confidence=0.79, bbox_coords={"box": [420, 210, 490, 430]}),
            Detection(incident_id=inc_crowd.id, label="person", confidence=0.81, bbox_coords={"box": [480, 200, 540, 420]})
        ]
        db.add_all(detections_a)

        # Incident B: Intrusion at Loading Dock Restricted Area
        inc_intrusion = Incident(
            camera_id=cam_loading.id,
            type="intrusion",
            severity="critical",
            snapshot_path="/static/snapshots/intrusion_loading_002.jpg",
            description="Restricted area breach: Unknown individual detected after hours at loading dock.",
        )
        db.add(inc_intrusion)
        db.commit()

        # Detections for Incident B
        det_person = Detection(
            incident_id=inc_intrusion.id,
            label="person",
            confidence=0.97,
            bbox_coords={"box": [50, 80, 220, 480]}
        )
        db.add(det_person)

        # Alerts for Incident B
        alert_email = Alert(
            incident_id=inc_intrusion.id,
            sent_to="security-lead@platform.com",
            method="email"
        )
        alert_sms = Alert(
            incident_id=inc_intrusion.id,
            sent_to="+15550199222",
            method="sms"
        )
        db.add_all([alert_email, alert_sms])

        # Incident C: Forbidden Object at Parking Lot
        inc_forbidden = Incident(
            camera_id=cam_parking.id,
            type="forbidden_object",
            severity="high",
            snapshot_path="/static/snapshots/forbidden_parking_003.jpg",
            description="Unattended weapon or prohibited object flagged in vehicle corridor.",
        )
        db.add(inc_forbidden)
        db.commit()

        # Detections for Incident C
        det_bag = Detection(
            incident_id=inc_forbidden.id,
            label="weapon",
            confidence=0.89,
            bbox_coords={"box": [120, 310, 180, 370]}
        )
        db.add(det_bag)

        # Alerts for Incident C
        alert_sms_parking = Alert(
            incident_id=inc_forbidden.id,
            sent_to="+15550199222",
            method="sms"
        )
        db.add(alert_sms_parking)

        db.commit()
        print("Database seeded with sample Incidents, Detections, and Alerts successfully!")

    except Exception as e:
        db.rollback()
        print(f"Error seeding database: {e}")
        raise e
    finally:
        db.close()

if __name__ == "__main__":
    seed_database()
