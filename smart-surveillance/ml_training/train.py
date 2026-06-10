import os
import sys
import numpy as np
import pandas as pd
import joblib
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import classification_report, accuracy_score

# Set seed for reproducibility
np.random.seed(42)

def generate_synthetic_data(num_samples: int = 5000) -> tuple:
    """
    Synthesizes a behavioral feature dataset representing normal, suspicious,
    and critical security scenarios.
    
    Returns:
        X (features): numpy array of shape (num_samples, 8)
        y (labels): numpy array of shape (num_samples,)
    """
    # 8 features: bbox_size, pos_x, pos_y, vel_x, vel_y, time_in_frame, person_count, time_of_day
    X = []
    y = []

    # Distribution split: 50% normal (0), 30% suspicious (1), 20% critical (2)
    n_normal = int(num_samples * 0.5)
    n_suspicious = int(num_samples * 0.3)
    n_critical = num_samples - n_normal - n_suspicious

    # --- 1. NORMAL BEHAVIOR (Class 0) ---
    # Pedestrians moving normally during standard hours
    for _ in range(n_normal):
        bbox_size = np.random.normal(15000.0, 3000.0) # normal person bounding box size
        pos_x = np.random.uniform(50.0, 590.0)
        pos_y = np.random.uniform(50.0, 430.0)
        vel_x = np.random.normal(2.5, 0.8) # moving velocity
        vel_y = np.random.normal(1.5, 0.5)
        time_in_frame = np.random.uniform(1.0, 12.0) # short transit time
        person_count = np.random.randint(1, 4) # low density
        time_of_day = np.random.uniform(8.0, 18.0) # daytime hours (8 AM - 6 PM)
        
        X.append([bbox_size, pos_x, pos_y, vel_x, vel_y, time_in_frame, person_count, time_of_day])
        y.append(0)

    # --- 2. SUSPICIOUS BEHAVIOR (Class 1) ---
    # Loitering, crowd spikes, or lingering in frame
    for _ in range(n_suspicious):
        # Sub-cases:
        case = np.random.choice(["loitering", "crowd_spike"])
        
        if case == "loitering":
            bbox_size = np.random.normal(18000.0, 4000.0)
            pos_x = np.random.uniform(100.0, 500.0)
            pos_y = np.random.uniform(100.0, 400.0)
            vel_x = np.random.normal(0.2, 0.1) # nearly stationary
            vel_y = np.random.normal(0.2, 0.1)
            time_in_frame = np.random.uniform(32.0, 90.0) # loitering > 30s
            person_count = np.random.randint(1, 3)
            time_of_day = np.random.uniform(7.0, 21.0)
            
        else: # crowd_spike
            bbox_size = np.random.normal(12000.0, 2000.0)
            pos_x = np.random.uniform(50.0, 590.0)
            pos_y = np.random.uniform(100.0, 400.0)
            vel_x = np.random.normal(1.8, 0.6)
            vel_y = np.random.normal(1.2, 0.4)
            time_in_frame = np.random.uniform(2.0, 25.0)
            person_count = np.random.randint(6, 12) # high count
            time_of_day = np.random.uniform(8.0, 20.0)
            
        X.append([bbox_size, pos_x, pos_y, vel_x, vel_y, time_in_frame, person_count, time_of_day])
        y.append(1)

    # --- 3. CRITICAL BEHAVIOR (Class 2) ---
    # After hours breaches, fleeing/running, or restricted area intrusions
    for _ in range(n_critical):
        case = np.random.choice(["after_hours", "running", "intrusion"])
        
        if case == "after_hours":
            bbox_size = np.random.normal(15000.0, 3000.0)
            pos_x = np.random.uniform(50.0, 590.0)
            pos_y = np.random.uniform(50.0, 430.0)
            vel_x = np.random.normal(0.8, 0.4)
            vel_y = np.random.normal(0.8, 0.4)
            time_in_frame = np.random.uniform(16.0, 50.0) # lingering > 15s after hours
            person_count = np.random.randint(1, 2)
            time_of_day = np.random.choice([np.random.uniform(0.0, 5.0), np.random.uniform(22.0, 24.0)]) # late night
            
        elif case == "running":
            bbox_size = np.random.normal(14000.0, 3000.0)
            pos_x = np.random.uniform(50.0, 590.0)
            pos_y = np.random.uniform(50.0, 430.0)
            vel_x = np.random.normal(7.5, 1.8) # very high speed
            vel_y = np.random.normal(6.5, 1.5)
            time_in_frame = np.random.uniform(1.0, 8.0)
            person_count = np.random.randint(1, 4)
            time_of_day = np.random.uniform(0.0, 24.0)
            
        else: # intrusion inside center zone [180, 180, 460, 380]
            bbox_size = np.random.normal(18000.0, 2000.0)
            pos_x = np.random.uniform(200.0, 440.0) # centered x
            pos_y = np.random.uniform(200.0, 360.0) # centered y
            vel_x = np.random.normal(1.2, 0.4)
            vel_y = np.random.normal(1.2, 0.4)
            time_in_frame = np.random.uniform(3.0, 30.0)
            person_count = np.random.randint(1, 2)
            time_of_day = np.random.uniform(0.0, 24.0)
            
        X.append([bbox_size, pos_x, pos_y, vel_x, vel_y, time_in_frame, person_count, time_of_day])
        y.append(2)

    return np.array(X), np.array(y)

def train_behavior_classifier():
    print("==================================================")
    print("Generating Synthetic Behavior Training Logs...")
    X, y = generate_synthetic_data(num_samples=5000)
    
    feature_names = ["bbox_size", "pos_x", "pos_y", "vel_x", "vel_y", "time_in_frame", "person_count", "time_of_day"]
    df = pd.DataFrame(X, columns=feature_names)
    df["label"] = y
    
    print(f"Data generated. Class breakdown:\n{df['label'].value_counts()}")
    
    # Train/test split
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)
    
    # Scale features
    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train)
    X_test_scaled = scaler.transform(X_test)
    
    print("\nFitting Random Forest Classifier model...")
    # Initialize Random Forest
    rf_model = RandomForestClassifier(
        n_estimators=100,
        max_depth=12,
        min_samples_split=4,
        random_state=42,
        n_jobs=-1
    )
    rf_model.fit(X_train_scaled, y_train)
    
    # Evaluate
    y_pred = rf_model.predict(X_test_scaled)
    acc = accuracy_score(y_test, y_pred)
    
    print("\n================ Model Evaluation ================")
    print(f"Test Accuracy: {acc * 100:.2f}%")
    print("\nClassification Report:")
    print(classification_report(y_test, y_pred, target_names=["Normal", "Suspicious", "Critical"]))
    
    # Check feature importances
    importances = rf_model.feature_importances_
    print("Feature Importances:")
    for name, imp in zip(feature_names, importances):
        print(f"  {name:15s}: {imp * 100:.2f}%")
    print("==================================================")
    
    # Serialize model artifacts
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    model_dir = os.path.join(base_dir, "backend", "ml_model")
    os.makedirs(model_dir, exist_ok=True)
    
    model_path = os.path.join(model_dir, "behavior_model.pkl")
    scaler_path = os.path.join(model_dir, "scaler.pkl")
    
    print(f"\nSaving model to: {model_path}")
    joblib.dump(rf_model, model_path)
    
    print(f"Saving scaler to: {scaler_path}")
    joblib.dump(scaler, scaler_path)
    
    print("✔ Model training and serialization complete.")

if __name__ == "__main__":
    train_behavior_classifier()
