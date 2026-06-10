# Smart Surveillance Analytics Platform

An enterprise-grade, real-time security monitoring and threat analytics console that integrates edge Computer Vision (OpenCV + YOLOv8), Machine Learning behavior classifiers (scikit-learn), FastAPI asynchronous events with WebSockets, and a premium dark-themed React + TailwindCSS dashboard.

---

## 🏛️ System Architecture

```mermaid
graph TD
    subgraph Edge_CV [CV Ingestion & ML Inference Engine]
        RTSP[RTSP/Simulation Feeds] --> FrameCap[OpenCV Frame Capture]
        FrameCap --> YOLO[YOLOv8 Object Detector]
        YOLO --> Track[Centroid Tracker]
        Track --> Feature[8-Dimension Feature Extractor]
        Feature --> ML[Random Forest Behavior Classifier]
    end

    subgraph Backend_Server [FastAPI Asynchronous Gateway]
        ML --> DB_Log[SQLAlchemy SQLite/PostgreSQL Engine]
        ML --> WS_Broker[WebSocket Connection Manager]
        DB_Log --> DB[(Database)]
    end

    subgraph Frontend_App [React Dashboard - Vite]
        WS_Broker -->|Real-Time Broadcast| UI_Live[Live Monitor View]
        DB -->|REST API Requests| UI_Logs[Incident logs]
        DB -->|REST API Requests| UI_Chart[Recharts Analytics]
    end
```

---

## 🚀 Key Engineering Core Implementations

### 1. Real-Time OpenCV + YOLOv8 + Centroid Tracking Pipeline
The backend spins up asynchronous daemon threads for each active camera registration at startup:
*   Ingests frames from video feeds or simulated environments using **OpenCV**.
*   Runs **YOLOv8** model inferences (`yolov8n.pt`) to locate and label security targets.
*   Updates an custom-built **Centroid Tracker** using Euclidean distance to keep consistent object IDs across frames.
*   Triggers rule alarms for **Intrusions** (secure perimeter zone bounds), **Suspicious Loitering** (objects tracked for $>30$ seconds), and **Crowd Spikes** ($>5$ people).

### 2. Machine Learning Behavior Classifier
Alarms are passed to a trained Random Forest classifier (`ml_model/classifier.py`) to grade threat levels (`normal`, `suspicious`, `critical`) based on the following features:
1.  `bbox_size`: Target bounding box area (spatial proximity).
2.  `vel_x` / `vel_y`: Horizontal and vertical velocity components.
3.  `time_in_frame`: Target tracking duration.
4.  `person_count`: Overall target density.
5.  `time_of_day`: Time component to weight late-night behaviors.

**Model Evaluation Statistics (Random Forest, depth=12)**:
*   **Holdout Test Accuracy**: 99.20%
*   **Category F1-Scores**: Normal: 0.99 | Suspicious: 1.00 | Critical: 0.98

### 3. Asynchronous WebSockets Alert Broker
When an anomaly is flagged, the stream processor:
1.  Saves an annotated JPG capture of the security breach frame.
2.  Commits records of the Incident, Detections, and system Alerts.
3.  Dispatches JSON payloads over established WebSockets.
4.  The React client subscribes to `/ws/live/{camera_id}` with exponential backoff reconnections, updating overlays and flashing alarm bars.

---

## 📂 Project Structure

```text
smart-surveillance/
├── backend/
│   ├── cv_engine/            # OpenCV capture, YOLO detector, Centroid Tracker
│   ├── ml_model/             # Serialized classifier model binaries and predictor
│   ├── models/               # SQLAlchemy DB entities (User, Camera, Incident, Detection, Alert)
│   ├── routes/               # API Router modules (auth, cameras, incidents, analytics)
│   ├── utils/                # Security utils, JWT, rate-limiters
│   ├── main.py               # FastAPI bootstrapper & WebSockets routes
│   ├── requirements.txt      # Python backend packages manifest
│   ├── seed_db.py            # SQLite db seed script
│   └── Dockerfile            # Python 3.11-slim image with OpenCV system dependencies
├── frontend/
│   ├── src/
│   │   ├── components/       # Navigation Sidebar component
│   │   ├── context/          # Global AuthContext provider
│   │   ├── pages/            # Dashboard pages (Login, LiveMonitor, Incidents, Analytics, Settings)
│   │   ├── services/         # Axios config (api.js), WebSocket manager (websocket.js)
│   │   ├── App.jsx           # Root layout and auth redirect gates
│   │   └── index.css         # TailwindCSS v4 configurations
│   ├── package.json          # Node dependencies (recharts, lucide-react, axios)
│   └── Dockerfile            # Multi-stage production Nginx serve script
├── ml_training/
│   ├── train.py              # Features synthesizer and Random Forest trainer
│   └── requirements.txt
├── docker-compose.yml        # Multi-container service orchestrator
└── README.md                 # Project documentation
```

---

## 🛠️ Step-by-Step Setup Guide

### Local Installation

#### 1. Configure and Run the Python Backend
Ensure Python 3.10+ is installed on your local environment.

```bash
# Navigate to the backend directory
cd backend

# Establish a virtual environment
python3 -m venv .venv
source .venv/bin/activate

# Install dependencies
pip install --upgrade pip
pip install -r requirements.txt

# Run initial SQLite database migrations and seed default values
python seed_db.py

# Launch FastAPI development server
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```
The FastAPI backend API documentation is available at `http://localhost:8000/docs`.

#### 2. Run the React Frontend
Ensure Node.js 18+ is installed.

```bash
# Navigate to the frontend directory
cd ../frontend

# Install dependencies
npm install

# Start Vite dev server
npm run dev
```
The dashboard interface will spin up at `http://localhost:5173`. 
*   **Admin Login**: `admin` / `admin123`
*   **Viewer Login**: `viewer` / `viewer123`

---

## 🐳 Docker Deployment

The entire surveillance stack can be containerized using Docker and Docker Compose. This starts a PostgreSQL database, the FastAPI backend, and an Nginx container serving the compiled React frontend.

```bash
# Navigate to the project root directory
cd smart-surveillance

# Build images and start container stacks
docker-compose up --build -d

# Verify container operations status
docker-compose ps
```

The services map to the following ports in Docker:
*   **React Web Application**: `http://localhost:80`
*   **FastAPI backend**: `http://localhost:8000`
*   **PostgreSQL Engine**: `http://localhost:5432`

---

## 🔐 API Routing Documentation

### Authentication (`/auth`)
*   `POST /auth/login` - Authenticates credentials, generates JWT, and registers an `httpOnly` secure cookie.
*   `POST /auth/logout` - Disposes access cookies and invalidates sessions.
*   `GET /auth/me` - Resolves active profile properties.

### Cameras (`/cameras`)
*   `GET /cameras` - Fetches all surveillance nodes (viewers and admins).
*   `POST /cameras` - Registers a new surveillance camera and launches its dynamic thread (admins only).

### Incidents (`/incidents`)
*   `GET /incidents` - Lists paginated, filtered historical breach events.
*   `GET /incidents/{id}` - Returns detail elements, including object detections and annotations.
*   `DELETE /incidents/{id}` - Removes records and files from disks (admins only).

### Analytics (`/analytics`)
*   `GET /analytics/summary` - Provides general aggregations of incident categories.
*   `GET /analytics/heatmap` - Groups alarm distributions chronologically and location-wise.
