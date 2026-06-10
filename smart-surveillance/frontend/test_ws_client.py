import os
import sys
import json
import time
import asyncio
import threading
import uvicorn
import websockets

# Ensure the root of smart-surveillance is in the python path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Set port for testing to avoid collisions
TEST_PORT = 8099

def run_fastapi_server():
    """Starts the uvicorn FastAPI server in a background thread."""
    # Ensure database is seeded prior to booting server
    # Importing backend.main starts the app context
    uvicorn.run("backend.main:app", host="127.0.0.1", port=TEST_PORT, log_level="warning")

def update_camera_to_simulation():
    from backend.database import SessionLocal
    from backend.models.camera import Camera
    db = SessionLocal()
    try:
        cam = db.query(Camera).filter(Camera.id == 1).first()
        if cam:
            cam.stream_url = "simulation"
            db.commit()
            print("✔ Camera 1 stream_url updated to 'simulation' in database.")
    except Exception as e:
        print(f"Warning: Could not update Camera 1 to simulation mode. Error: {e}")
    finally:
        db.close()

async def test_websocket_pipeline():
    print("==================================================")
    print("Starting End-to-End WebSocket Pipeline Tests...")
    print("==================================================")
    
    # Update Camera 1 URL in DB to run simulation mode during tests
    update_camera_to_simulation()
    
    # 1. Start uvicorn server in a daemon thread

    print(f"Bootstrapping FastAPI server on port {TEST_PORT}...")
    server_thread = threading.Thread(target=run_fastapi_server, daemon=True)
    server_thread.start()
    
    # Give uvicorn server 8.0 seconds to spin up and load YOLOv8 models
    time.sleep(8.0)

    
    ws_url = f"ws://127.0.0.1:{TEST_PORT}/ws/live/1"
    print(f"Connecting client to WebSocket url: {ws_url}")
    
    try:
        async with websockets.connect(ws_url) as websocket:
            print("✔ Client socket connected successfully.")
            print("Waiting for real-time alert broadcast from CV engine thread...")
            
            # Read first payload broadcasted by CV thread (timeout 15 seconds)
            message = await asyncio.wait_for(websocket.recv(), timeout=15.0)
            alert = json.loads(message)
            
            print(f"\n✔ ALERT RECEIVED OVER WEBSOCKET: {json.dumps(alert, indent=2)}")
            
            # Assertions
            assert alert["type"] == "alert"
            assert alert["camera_id"] == 1
            assert "incident_type" in alert
            assert "severity" in alert
            assert "snapshot_url" in alert
            
            print("\n==================================================")
            print("🎉 WEBSOCKET PIPELINE END-TO-END VALIDATION PASSED!")
            print("==================================================")
            
    except asyncio.TimeoutError:
        print("Error: Timeout waiting for WebSocket alert payload. Ensure CV thread started.")
        sys.exit(1)
    except Exception as e:
        print(f"Test Failed: {e}")
        sys.exit(1)

if __name__ == "__main__":
    asyncio.run(test_websocket_pipeline())
