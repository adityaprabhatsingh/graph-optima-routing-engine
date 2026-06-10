import os
import cv2
import numpy as np
from ultralytics import YOLO

class YOLODetector:
    def __init__(self, model_name: str = "yolov8n.pt"):
        """
        Initializes the YOLOv8 object detector.
        Downloads the model automatically from Ultralytics if not found locally.
        """
        # Resolve model path to absolute backend directory to avoid duplicate downloads
        backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        abs_model_path = os.path.join(backend_dir, model_name)
        self.model = YOLO(abs_model_path)

        
        # Mapping COCO class IDs to target schema types
        # 0: person
        # 2: car, 3: motorcycle, 5: bus, 7: truck -> vehicle
        # 24: backpack, 26: handbag, 28: suitcase, 43: knife -> forbidden_object
        self.target_classes = {
            0: "person",
            2: "vehicle",      # car
            3: "vehicle",      # motorcycle
            5: "vehicle",      # bus
            7: "vehicle",      # truck
            24: "forbidden_object", # backpack
            26: "forbidden_object", # handbag
            28: "forbidden_object", # suitcase
            43: "forbidden_object", # knife
        }

    def detect_objects(self, frame: np.ndarray, confidence_threshold: float = 0.5) -> list:
        """
        Performs YOLOv8 object detection on a single frame.
        
        Returns a list of detections:
            [{"label": "person", "confidence": 0.89, "bbox": [x_min, y_min, x_max, y_max]}, ...]
        """
        results = self.model(frame, verbose=False)
        detections = []
        
        if not results:
            return detections
            
        for result in results:
            boxes = result.boxes
            for box in boxes:
                # Confidence score
                conf = float(box.conf[0])
                if conf < confidence_threshold:
                    continue
                    
                # Class label
                cls_id = int(box.cls[0])
                if cls_id not in self.target_classes:
                    continue
                    
                label = self.target_classes[cls_id]
                
                # Bounding box coordinates [x_min, y_min, x_max, y_max]
                xyxy = box.xyxy[0].tolist()
                x_min, y_min, x_max, y_max = map(int, xyxy)
                
                detections.append({
                    "label": label,
                    "confidence": conf,
                    "bbox": [x_min, y_min, x_max, y_max]
                })
                
        return detections

    def draw_annotations(self, frame: np.ndarray, detections: list) -> np.ndarray:
        """
        Draws bounding boxes, labels, and confidence levels onto the frame.
        """
        annotated_frame = frame.copy()
        for det in detections:
            x_min, y_min, x_max, y_max = det["bbox"]
            label = det["label"]
            conf = det["confidence"]
            
            # Color schema by label type
            if label == "forbidden_object":
                color = (0, 0, 255) # Red for weapons/backpacks
            elif label == "person":
                color = (0, 255, 0) # Green for persons
            else:
                color = (255, 0, 0) # Blue for vehicles
                
            # Draw box
            cv2.rectangle(annotated_frame, (x_min, y_min), (x_max, y_max), color, 2)
            
            # Draw text banner
            text = f"{label} ({conf:.2f})"
            font_scale = 0.5
            thickness = 1
            text_size, _ = cv2.getTextSize(text, cv2.FONT_HERSHEY_SIMPLEX, font_scale, thickness)
            
            # Text background rectangle
            cv2.rectangle(
                annotated_frame, 
                (x_min, y_min - text_size[1] - 5), 
                (x_min + text_size[0], y_min), 
                color, 
                cv2.FILLED
            )
            
            # Draw text
            cv2.putText(
                annotated_frame, 
                text, 
                (x_min, y_min - 3), 
                cv2.FONT_HERSHEY_SIMPLEX, 
                font_scale, 
                (255, 255, 255), 
                thickness, 
                cv2.LINE_AA
            )
            
        return annotated_frame
