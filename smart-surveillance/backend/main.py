import os
import asyncio
import threading
from contextlib import asynccontextmanager
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from typing import Dict, List, Tuple

# Import database context
from backend.database import SessionLocal
from backend.models.camera import Camera
from backend.cv_engine.pipeline import StreamProcessor, set_running_loop

# Import routers
from backend.routes.auth import router as auth_router
from backend.routes.cameras import router as cameras_router
from backend.routes.incidents import router as incidents_router
from backend.routes.analytics import router as analytics_router

# Global dictionary tracking active processors: camera_id -> (ProcessorInstance, ThreadInstance)
active_processors: Dict[int, Tuple[StreamProcessor, threading.Thread]] = {}

# Connections manager instance
class ConnectionManager:
    def __init__(self):
        self.active_connections: Dict[int, List[WebSocket]] = {}

    async def connect(self, websocket: WebSocket, camera_id: int):
        await websocket.accept()
        if camera_id not in self.active_connections:
            self.active_connections[camera_id] = []
        self.active_connections[camera_id].append(websocket)
        print(f"WebSocket client connected to camera ID: {camera_id}")

    def disconnect(self, websocket: WebSocket, camera_id: int):
        if camera_id in self.active_connections:
            if websocket in self.active_connections[camera_id]:
                self.active_connections[camera_id].remove(websocket)
            if not self.active_connections[camera_id]:
                del self.active_connections[camera_id]
        print(f"WebSocket client disconnected from camera ID: {camera_id}")

    async def broadcast_to_camera(self, camera_id: int, alert_payload: dict):
        if camera_id in self.active_connections:
            for connection in self.active_connections[camera_id]:
                try:
                    await connection.send_json(alert_payload)
                except Exception:
                    pass

manager = ConnectionManager()

def start_processor_for_camera(camera_id: int, stream_url: str):
    """Launches a daemonized StreamProcessor thread for a specific camera channel."""
    global active_processors
    if camera_id in active_processors:
        return
        
    processor = StreamProcessor(camera_id=camera_id, stream_url=stream_url, manager_instance=manager)
    thread = threading.Thread(target=processor.start, daemon=True)
    thread.start()
    active_processors[camera_id] = (processor, thread)
    print(f"✔ Daemon stream thread started for Camera ID: {camera_id}")

def stop_processor_for_camera(camera_id: int):
    """Stops and cleans up a running StreamProcessor thread."""
    global active_processors
    if camera_id in active_processors:
        processor, thread = active_processors[camera_id]
        processor.stop()
        del active_processors[camera_id]
        print(f"✔ Daemon stream thread stopped for Camera ID: {camera_id}")

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup hook: Register async event loop and start threads for all active cameras
    set_running_loop(asyncio.get_running_loop())
    
    db = SessionLocal()
    try:
        active_cams = db.query(Camera).filter(Camera.status == "active").all()
        print(f"Startup: Spawning threads for {len(active_cams)} active cameras.")
        for cam in active_cams:
            start_processor_for_camera(cam.id, cam.stream_url)
    except Exception as e:
        print(f"Startup Error running stream threads: {e}")
    finally:
        db.close()
        
    yield
    
    # Shutdown hook: Stop all running camera stream threads
    print("Shutdown: Terminating all active camera stream threads.")
    for cam_id in list(active_processors.keys()):
        stop_processor_for_camera(cam_id)

# Initialize the FastAPI App with Lifespan
app = FastAPI(
    title="Smart Surveillance Analytics Platform API",
    description="Real-time surveillance analytics engine backend supporting CV alerts, JWT auth, and dashboard management.",
    version="1.0.0",
    lifespan=lifespan
)


# Configure CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
        "http://localhost:80",
        "http://localhost"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Ensure Static Snapshots directory exists
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
STATIC_DIR = os.path.join(BASE_DIR, "static")
SNAPSHOTS_DIR = os.path.join(STATIC_DIR, "snapshots")
os.makedirs(SNAPSHOTS_DIR, exist_ok=True)

# Mount Static Files for Snapshot URL access
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")

# Mount API Routers
app.include_router(auth_router)
app.include_router(cameras_router)
app.include_router(incidents_router)
app.include_router(analytics_router)


# manager instance for WebSockets is defined above (ConnectionManager)

@app.websocket("/ws/live/{camera_id}")
async def websocket_endpoint(websocket: WebSocket, camera_id: int):
    await manager.connect(websocket, camera_id)
    try:
        # Loop to keep the connection open to listen for client messages
        while True:
            # Block and wait for client frames (usually heartbeat or empty frames)
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket, camera_id)
    except Exception as e:
        print(f"WebSocket Error: {e}")
        manager.disconnect(websocket, camera_id)


# Root health-check endpoint
@app.get("/", tags=["Health"])
async def root_health_check():
    return {
        "status": "healthy",
        "service": "Smart Surveillance Analytics Backend",
        "version": "1.0.0"
    }
