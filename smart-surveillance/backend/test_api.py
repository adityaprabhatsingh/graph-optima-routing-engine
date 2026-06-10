import sys
import os
from fastapi.testclient import TestClient

# Ensure the root of smart-surveillance is in the python path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from backend.main import app

client = TestClient(app)

def test_api():
    print("==================================================")
    print("Starting API Router and Authorization Validation Tests...")
    print("==================================================")
    
    # 1. Healthcheck Endpoint
    resp = client.get("/")
    assert resp.status_code == 200
    assert resp.json()["status"] == "healthy"
    print("✔ Healthcheck endpoint validation passed.")
    
    # 2. Login authentication (invalid credentials check)
    resp = client.post("/auth/login", json={"username": "admin", "password": "wrongpassword123"})
    assert resp.status_code == 401
    print("✔ Auth Login validation: Invalid password rejected successfully.")
    
    # 3. Login authentication (valid credentials check)
    resp = client.post("/auth/login", json={"username": "admin", "password": "admin123"})
    assert resp.status_code == 200
    token_data = resp.json()
    assert "access_token" in token_data
    token = token_data["access_token"]
    print("✔ Auth Login validation: Valid admin credentials accepted, JWT issued.")
    
    # Header authorization structure for admin queries
    admin_headers = {"Authorization": f"Bearer {token}"}
    
    # 4. User Profile Retrieval
    resp = client.get("/auth/me", headers=admin_headers)
    assert resp.status_code == 200
    profile = resp.json()
    assert profile["username"] == "admin"
    assert profile["role"] == "admin"
    print("✔ Auth Me: Successfully fetched authenticated operator profile.")
    
    # 5. List cameras (Admin/Viewer privilege check)
    resp = client.get("/cameras", headers=admin_headers)
    assert resp.status_code == 200
    cameras = resp.json()
    assert len(cameras) > 0
    print(f"✔ Cameras list: Retracted database registers (found {len(cameras)} cameras).")
    
    # 6. Add camera (Admin authorization check)
    import time
    t_key = int(time.time())
    new_cam = {
        "name": f"Vault Corridor {t_key}",
        "location": "Building C - Vault corridor",
        "stream_url": f"rtsp://demo-stream:554/vault_corridor_{t_key}"
    }

    resp = client.post("/cameras", json=new_cam, headers=admin_headers)
    assert resp.status_code == 201
    created = resp.json()
    assert created["name"] == f"Vault Corridor {t_key}"

    print("✔ Add camera: Successfully created camera registry using Admin role.")
    
    # 7. List incidents (Viewer/Admin privilege check)
    resp = client.get("/incidents", headers=admin_headers)
    assert resp.status_code == 200
    incidents = resp.json()
    assert len(incidents) > 0
    print(f"✔ Incidents list: Successfully retrieved records (found {len(incidents)} incidents).")
    
    # 8. Detailed incident fetch (nested detections)
    first_incident_id = incidents[0]["id"]
    resp = client.get(f"/incidents/{first_incident_id}", headers=admin_headers)
    assert resp.status_code == 200
    details = resp.json()
    assert "detections" in details
    assert "camera" in details
    print(f"✔ Incident detail: Successfully fetched ID {first_incident_id} with nested objects.")
    
    # 9. Analytics Aggregations: Summary
    resp = client.get("/analytics/summary", headers=admin_headers)
    assert resp.status_code == 200
    summary = resp.json()
    assert "total_incidents" in summary
    assert "by_type" in summary
    assert "by_severity" in summary
    print("✔ Analytics Summary: Incident stats aggregated successfully.")
    
    # 10. Analytics Aggregations: Heatmap
    resp = client.get("/analytics/heatmap", headers=admin_headers)
    assert resp.status_code == 200
    heatmap = resp.json()
    assert "by_hour" in heatmap
    assert "by_zone" in heatmap
    print("✔ Analytics Heatmap: Hourly and zone activity heatmaps aggregated successfully.")
    
    # 11. Role authorization check: Viewer blocked from Admin-only actions
    # Log in as viewer
    resp = client.post("/auth/login", json={"username": "viewer", "password": "viewer123"})
    assert resp.status_code == 200
    viewer_token = resp.json()["access_token"]
    viewer_headers = {"Authorization": f"Bearer {viewer_token}"}
    
    # Viewer tries to add a camera (should return HTTP 403 Forbidden)
    resp = client.post("/cameras", json={
        "name": "Lobby Sidegate Cam",
        "location": "Unauthorized lobby zone",
        "stream_url": "rtsp://demo-stream:554/lobby_sidegate"
    }, headers=viewer_headers)
    assert resp.status_code == 403
    print("✔ Role Authorization validation: Viewer blocked from registering camera (HTTP 403).")
    
    # Viewer tries to delete an incident (should return HTTP 403 Forbidden)
    resp = client.delete(f"/incidents/{first_incident_id}", headers=viewer_headers)
    assert resp.status_code == 403
    print("✔ Role Authorization validation: Viewer blocked from deleting incident (HTTP 403).")
    
    # 12. Rate-limiter validation check
    # Make multiple calls to login to test trigger (threshold is 5 requests per 60s)
    # We already made 3 login requests in this run. Making 3 more should trigger 429.
    rate_limited = False
    for i in range(5):
        resp = client.post("/auth/login", json={"username": "admin", "password": "wrongpassword"})
        if resp.status_code == 429:
            rate_limited = True
            break
    assert rate_limited == True
    print("✔ Rate Limiter validation: Brute force block triggered 429 response successfully.")
    
    print("==================================================")
    print("🎉 ALL API ENDPOINT AND SECURITY TESTS PASSED!")
    print("==================================================")

if __name__ == "__main__":
    test_api()
