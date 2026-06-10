import os
import joblib
import numpy as np

# Load model and scaler on module import
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
model_path = os.path.join(BASE_DIR, "behavior_model.pkl")
scaler_path = os.path.join(BASE_DIR, "scaler.pkl")

model = None
scaler = None

if os.path.exists(model_path) and os.path.exists(scaler_path):
    try:
        model = joblib.load(model_path)
        scaler = joblib.load(scaler_path)
        print("✔ ML Behavior Classifier model and scaler successfully loaded.")
    except Exception as e:
        print(f"Warning: Failed to load ML model, falling back to heuristics. Error: {e}")
else:
    print("Warning: ML model files not found. Using heuristic fallback classifier.")

def classify(
    bbox_size: float,
    position: tuple,
    velocity: tuple,
    time_in_frame: float,
    person_count: int,
    time_of_day: float
) -> str:
    """
    Classifies operator behavior based on target features.
    If the trained Random Forest model is available, it makes a prediction.
    Otherwise, it falls back to heuristic-based logical rules.
    """
    global model, scaler
    
    if model is not None and scaler is not None:
        try:
            # Features: bbox_size, pos_x, pos_y, vel_x, vel_y, time_in_frame, person_count, time_of_day
            features = np.array([[
                bbox_size,
                float(position[0]),
                float(position[1]),
                float(velocity[0]),
                float(velocity[1]),
                time_in_frame,
                float(person_count),
                time_of_day
            ]])
            
            # Scale features
            scaled_features = scaler.transform(features)
            
            # Predict
            pred = int(model.predict(scaled_features)[0])
            
            # Map predictions: 0 -> normal, 1 -> suspicious, 2 -> critical
            mapping = {0: "normal", 1: "suspicious", 2: "critical"}
            return mapping.get(pred, "normal")
            
        except Exception as e:
            # Fallback on inference exception
            print(f"Warning: ML inference error, using heuristic fallback. Error: {e}")
            
    # --- HEURISTIC FALLBACK LOGIC ---
    # Rule 1: Loitering (> 30 seconds) -> suspicious
    if time_in_frame > 30.0:
        return "suspicious"
        
    # Rule 2: Late night presence with loitering/lingering (> 15 seconds after hours) -> critical
    is_after_hours = (time_of_day < 6.0) or (time_of_day > 22.0)
    if is_after_hours and time_in_frame > 15.0:
        return "critical"
        
    # Rule 3: Crowd spike (> 8 people in frame) -> suspicious
    if person_count > 8:
        return "suspicious"
        
    # Default case
    return "normal"

