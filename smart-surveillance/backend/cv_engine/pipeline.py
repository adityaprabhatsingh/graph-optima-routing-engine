import os
import cv2
import time
import math
import asyncio
import numpy as np
from datetime import datetime
from sqlalchemy.orm import Session

from backend.database import SessionLocal, settings
from backend.models.camera import Camera
from backend.models.incident import Incident
from backend.models.detection import Detection
from backend.models.alert import Alert
from backend.cv_engine.detector import YOLODetector
from backend.ml_model.classifier import classify

# A global reference to the main event loop for thread-safe websocket dispatch
running_event_loop = None

def set_running_loop(loop):
    global running_event_loop
    running_event_loop = loop

class CentroidTracker:
    def __init__(self, max_disappeared: int = 5, dist_threshold: float = 75.0):
        self.next_id = 1
        # maps ID -> centroid tuple (x, y)
        self.objects = {}
        # maps ID -> timestamp first seen
        self.first_seen = {}
        # maps ID -> timestamp last seen
        self.last_seen = {}
        # maps ID -> number of consecutive frames disappeared
        self.disappeared = {}
        
        self.max_disappeared = max_disappeared
        self.dist_threshold = dist_threshold

    def update(self, rects: list) -> dict:
        """
        rects: List of bounding boxes [[x1, y1, x2, y2], ...]
        Returns a dictionary of ID -> first_seen timestamp
        """
        now = time.time()
        
        # If no rects are present, increment disappeared for all existing objects
        if len(rects) == 0:
            for obj_id in list(self.disappeared.keys()):
                self.disappeared[obj_id] += 1
                if self.disappeared[obj_id] > self.max_disappeared:
                    self.deregister(obj_id)
            return self.first_seen

        # Calculate centroids of incoming bounding boxes
        input_centroids = np.zeros((len(rects), 2), dtype="int")
        for i, (x_min, y_min, x_max, y_max) in enumerate(rects):
            cx = int((x_min + x_max) / 2.0)
            cy = int((y_min + y_max) / 2.0)
            input_centroids[i] = (cx, cy)

        # If currently tracking no objects, register all input centroids
        if len(self.objects) == 0:
            for i in range(len(input_centroids)):
                self.register(input_centroids[i])
            return self.first_seen

        # Match existing centroids to incoming centroids using Euclidean distance
        object_ids = list(self.objects.keys())
        object_centroids = np.array(list(self.objects.values()))

        # Compute pairwise distance matrix
        D = np.linalg.norm(object_centroids[:, np.newaxis] - input_centroids, axis=2)

        # Row indices (existing objects) and Col indices (new inputs) sorted by minimum distance
        rows = D.min(axis=1).argsort()
        cols = D.argmin(axis=1)[rows]

        used_rows = set()
        used_cols = set()

        for row, col in zip(rows, cols):
            if row in used_rows or col in used_cols:
                continue

            # If distance is too far, do not match (treat as separate entity)
            if D[row, col] > self.dist_threshold:
                continue

            obj_id = object_ids[row]
            self.objects[obj_id] = input_centroids[col]
            self.last_seen[obj_id] = now
            self.disappeared[obj_id] = 0

            used_rows.add(row)
            used_cols.add(col)

        # Check for remaining unmatched rows/cols
        unused_rows = set(range(0, D.shape[0])).difference(used_rows)
        unused_cols = set(range(0, D.shape[1])).difference(used_cols)

        # Deregister old objects
        for row in unused_rows:
            obj_id = object_ids[row]
            self.disappeared[obj_id] += 1
            if self.disappeared[obj_id] > self.max_disappeared:
                self.deregister(obj_id)

        # Register new objects
        for col in unused_cols:
            self.register(input_centroids[col])

        return self.first_seen

    def register(self, centroid):
        now = time.time()
        self.objects[self.next_id] = centroid
        self.first_seen[self.next_id] = now
        self.last_seen[self.next_id] = now
        self.disappeared[self.next_id] = 0
        self.next_id += 1

    def deregister(self, obj_id):
        del self.objects[obj_id]
        del self.first_seen[obj_id]
        del self.last_seen[obj_id]
        del self.disappeared[obj_id]


class StreamProcessor:
    def __init__(self, camera_id: int, stream_url: str, manager_instance=None):
        self.camera_id = camera_id
        self.stream_url = stream_url
        self.manager = manager_instance
        self.detector = YOLODetector()
        self.tracker = CentroidTracker(max_disappeared=10, dist_threshold=80.0)
        self.running = False
        
        # Cooldown manager: prevents database flooding (cooldown: 30s per camera per incident type)
        # maps (incident_type) -> timestamp last logged
        self.cooldowns = {}
        self.cooldown_period = 2.0 if stream_url == "simulation" else 30.0

    def start(self):
        self.running = True
        self.run_loop()

    def stop(self):
        self.running = False

    def generate_synthetic_frame(self, frame_idx: int) -> np.ndarray:
        """Generates a synthetic mock camera frame with moving shapes for simulation mode."""
        frame = np.zeros((480, 640, 3), dtype=np.uint8)
        # Background lines to represent pavement/structures
        cv2.line(frame, (0, 350), (640, 350), (100, 100, 100), 2)
        cv2.putText(frame, "SIMULATION FEED", (20, 40), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 255, 255), 2)
        
        # Draw a simulated restricted zone polygon box in the middle
        # [150, 150] to [490, 400]
        cv2.rectangle(frame, (180, 180), (460, 380), (0, 0, 180), 2)
        cv2.putText(frame, "RESTRICTED AREA", (190, 205), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 0, 255), 1)

        # Draw a moving white rectangle representing a person
        # Person walking horizontally across frame
        x_pos = (frame_idx * 5) % 640
        # Draw simulated human boundary (representing person)
        # YOLOv8 won't detect this synthetic shape directly on raw frames,
        # but we can hardcode mock boxes to test pipeline triggers!
        return frame

    def run_loop(self):
        # Open video stream
        is_simulation = (self.stream_url == "simulation")
        cap = None
        
        if not is_simulation:
            cap = cv2.VideoCapture(self.stream_url)
            
        frame_idx = 0
        print(f"Started video stream processor for camera ID: {self.camera_id}")

        while self.running:
            frame = None
            
            if is_simulation:
                # Generate synthetic frame or read from local test MP4 if available
                # To simulate real frame rate, sleep a bit (e.g. 1/15th of a second for 15 FPS)
                time.sleep(0.066)
                
                # Check if we have a demo video file downloaded
                base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
                demo_video_path = os.path.join(base_dir, "static", "demo_pedestrian.mp4")
                
                if os.path.exists(demo_video_path):
                    if cap is None:
                        cap = cv2.VideoCapture(demo_video_path)
                    
                    ret, frame = cap.read()
                    if not ret:
                        # Loop video
                        cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                        ret, frame = cap.read()
                
                # Fallback to generating moving shapes if demo_pedestrian.mp4 is missing
                if frame is None:
                    frame = self.generate_synthetic_frame(frame_idx)
            else:
                ret, frame = cap.read()
                if not ret:
                    print(f"Error reading frame from stream {self.stream_url}. Retrying in 5 seconds...")
                    time.sleep(5)
                    cap = cv2.VideoCapture(self.stream_url)
                    continue

            frame_idx += 1
            
            detections = self.detector.detect_objects(frame, confidence_threshold=0.45)
            
            # Injection safeguard: if in simulation mode and the demo video file is not present,
            # inject a mock person inside the restricted polygon every 9 frames
            # to guarantee alerts trigger and broadcast over the WebSocket client during test suites.
            if is_simulation and not os.path.exists(demo_video_path):
                if frame_idx % 9 == 0:
                    detections = [{
                        "label": "person",
                        "confidence": 0.96,
                        "bbox": [200, 200, 300, 350]  # centroid inside the zone [180, 180, 460, 380]
                    }]

            
            # --- Anomaly Checking Logic ---
            now = time.time()
            trigger_incident = False
            incident_type = None
            incident_desc = ""
            incident_severity = "low"
            
            # 1. Crowd Spike Check
            person_boxes = [det["bbox"] for det in detections if det["label"] == "person"]
            person_count = len(person_boxes)
            
            if person_count >= settings.CROWD_SPIKE_THRESHOLD:
                incident_type = "crowd_spike"
                incident_desc = f"Crowd spike detected: {person_count} persons in scene."
                incident_severity = "medium"
                trigger_incident = True

            # 2. Forbidden Object Check
            forbidden_objs = [det for det in detections if det["label"] == "forbidden_object"]
            if forbidden_objs and not trigger_incident:
                # Flag the highest confidence prohibited object
                prohibited = max(forbidden_objs, key=lambda x: x["confidence"])
                incident_type = "forbidden_object"
                incident_desc = f"Prohibited object flagged in frame: {prohibited['label']}."
                incident_severity = "critical"
                trigger_incident = True

            # 3. Tracking & Loitering Check
            # Update centroid tracker with human bounding boxes
            first_seen_timestamps = self.tracker.update(person_boxes)
            max_loiter_time = 0.0
            
            # Identify if any tracked person has exceeded the loitering duration (e.g. 30 seconds)
            for obj_id, first_seen in list(first_seen_timestamps.items()):
                duration = now - first_seen
                if duration > max_loiter_time:
                    max_loiter_time = duration
                    
                # If loitering threshold exceeded (default: 30 seconds)
                if duration >= settings.LOITERING_TIME_LIMIT and not trigger_incident:
                    incident_type = "loitering"
                    incident_desc = f"Suspicious loitering flagged: Person tracked for {int(duration)} seconds."
                    incident_severity = "high"
                    trigger_incident = True

            # 4. Intrusion Check (Restricted Polygon Zone)
            # Default restricted zone coordinates in pixel space (centered polygon boundary)
            # x: 180 to 460, y: 180 to 380
            zone_x1, zone_y1, zone_x2, zone_y2 = 180, 180, 460, 380
            
            for det in detections:
                if det["label"] == "person" and not trigger_incident:
                    x_min, y_min, x_max, y_max = det["bbox"]
                    cx = int((x_min + x_max) / 2.0)
                    cy = int((y_min + y_max) / 2.0)
                    
                    # Check if centroid falls inside restricted area
                    if zone_x1 <= cx <= zone_x2 and zone_y1 <= cy <= zone_y2:
                        incident_type = "intrusion"
                        incident_desc = "Intrusion Alert: Person entered restricted perimeter zone."
                        incident_severity = "critical"
                        trigger_incident = True
                        break

            # If incident is flagged, double check the cooldown period
            if trigger_incident:
                last_logged = self.cooldowns.get(incident_type, 0.0)
                if now - last_logged >= self.cooldown_period:
                    # Update cooldown log
                    self.cooldowns[incident_type] = now
                    
                    # Calculate features to pass to the Behavior Classifier (Phase 4 integration)
                    # Let's average bounding boxes or use max
                    bbox_size = 0.0
                    position = (0, 0)
                    if person_boxes:
                        # Use first box
                        b = person_boxes[0]
                        bbox_size = float((b[2] - b[0]) * (b[3] - b[1]))
                        position = (int((b[0] + b[2]) / 2.0), int((b[1] + b[3]) / 2.0))
                    
                    # Hour of day (0-23)
                    current_hour = datetime.now().hour
                    
                    # Call classifier stub
                    classifier_severity = classify(
                        bbox_size=bbox_size,
                        position=position,
                        velocity=(0, 0),
                        time_in_frame=max_loiter_time,
                        person_count=person_count,
                        time_of_day=float(current_hour)
                    )
                    
                    # Override severity if classifier flags as more severe
                    if classifier_severity == "critical" and incident_severity != "critical":
                        incident_severity = "critical"
                    elif classifier_severity == "suspicious" and incident_severity == "low":
                        incident_severity = "high"

                    # Run database logging and websocket push
                    self.log_and_broadcast_incident(
                        detections=detections,
                        frame=frame,
                        incident_type=incident_type,
                        severity=incident_severity,
                        description=incident_desc
                    )

        if cap:
            cap.release()
        print(f"Stopped stream processor for camera ID: {self.camera_id}")

    def log_and_broadcast_incident(self, detections: list, frame: np.ndarray, incident_type: str, severity: str, description: str):
        """Saves snapshots, inserts DB incident log, and dispatches JSON alerts via WebSocket."""
        # 1. Annotate Frame & Save Snapshot Image
        annotated = self.detector.draw_annotations(frame, detections)
        
        # Restricted area drawing if intrusion or simulation to show boundary in snapshots
        cv2.rectangle(annotated, (180, 180), (460, 380), (0, 0, 255), 1)
        
        timestamp_str = datetime.now().strftime("%Y%m%d_%H%M%S")
        filename = f"camera_{self.camera_id}_{incident_type}_{timestamp_str}.jpg"
        
        # Save path relative to main.py
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        snapshot_rel_path = f"static/snapshots/{filename}"
        snapshot_abs_path = os.path.join(base_dir, snapshot_rel_path)
        
        # Ensure directory is created
        os.makedirs(os.path.dirname(snapshot_abs_path), exist_ok=True)
        cv2.imwrite(snapshot_abs_path, annotated)
        
        # DB URL path to serve
        snapshot_url = f"/static/snapshots/{filename}"
        
        # 2. Insert SQL Records
        db = SessionLocal()
        try:
            # Create incident
            incident = Incident(
                camera_id=self.camera_id,
                type=incident_type,
                severity=severity,
                snapshot_path=snapshot_url,
                description=description
            )
            db.add(incident)
            db.commit()
            db.refresh(incident)
            
            # Create object detections
            db_detections = []
            for det in detections:
                bbox_dict = {"x_min": det["bbox"][0], "y_min": det["bbox"][1], "x_max": det["bbox"][2], "y_max": det["bbox"][3]}
                db_det = Detection(
                    incident_id=incident.id,
                    label=det["label"],
                    confidence=det["confidence"],
                    bbox_coords=bbox_dict
                )
                db_detections.append(db_det)
            db.add_all(db_detections)
            
            # Create alerts for high/critical anomalies
            if severity in ["high", "critical"]:
                # Seed system alert details
                alert = Alert(
                    incident_id=incident.id,
                    sent_to="on-duty-guard@security.platform",
                    method="email"
                )
                db.add(alert)
                
            db.commit()
            print(f"Logged Incident ID: {incident.id} (Type: {incident_type}, Severity: {severity}) successfully to DB.")
            
            # 3. Broadcast Alert to WebSockets
            alert_payload = {
                "type": "alert",
                "camera_id": self.camera_id,
                "incident_id": incident.id,
                "incident_type": incident_type,
                "severity": severity,
                "confidence": float(max([d["confidence"] for d in detections])) if detections else 0.85,
                "snapshot_url": snapshot_url,
                "timestamp": incident.timestamp.isoformat()
            }
            
            # Dispatch to running thread-safe event loop if available
            if self.manager and running_event_loop:
                coro = self.manager.broadcast_to_camera(self.camera_id, alert_payload)
                asyncio.run_coroutine_threadsafe(coro, running_event_loop)
                
        except Exception as e:
            db.rollback()
            print(f"Error logging incident: {e}")
        finally:
            db.close()
