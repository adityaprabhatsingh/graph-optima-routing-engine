/**
 * WebSocket manager for subscribing to real-time security alert broadcasts
 * from the FastAPI surveillance CV engine.
 */
export class LiveAlertSocket {
  constructor(cameraId, onAlertCallback) {
    this.cameraId = cameraId;
    this.onAlertCallback = onAlertCallback;
    this.socket = null;
    this.reconnectDelay = 1000;        // Start backoff at 1s
    this.maxReconnectDelay = 16000;    // Cap backoff at 16s
    this.reconnectTimer = null;
    this.isClosedIntentional = false;
  }

  connect() {
    this.isClosedIntentional = false;
    
    // Dynamically resolve ws/wss protocol and backend port (defaults to port 8000 in dev)
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const host = window.location.hostname === "localhost" ? "localhost:8000" : window.location.host;
    const wsUrl = `${protocol}//${host}/ws/live/${this.cameraId}`;

    console.log(`Connecting WebSocket client to: ${wsUrl}`);
    this.socket = new WebSocket(wsUrl);

    this.socket.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (this.onAlertCallback) {
          this.onAlertCallback(payload);
        }
      } catch (err) {
        console.error("Failed to parse incoming WebSocket alert payload:", err);
      }
    };

    this.socket.onopen = () => {
      console.log(`✔ WebSocket channel established for Camera ID: ${this.cameraId}`);
      this.reconnectDelay = 1000; // Reset backoff delay
    };

    this.socket.onclose = () => {
      console.log(`WebSocket channel closed for Camera ID: ${this.cameraId}`);
      if (!this.isClosedIntentional) {
        this.attemptReconnect();
      }
    };

    this.socket.onerror = (error) => {
      console.error("WebSocket connection encountered an error:", error);
      this.socket.close(); // Trigger onclose event handler
    };
  }

  attemptReconnect() {
    console.log(`Attempting socket reconnect in ${this.reconnectDelay}ms...`);
    clearTimeout(this.reconnectTimer);
    
    this.reconnectTimer = setTimeout(() => {
      this.reconnectDelay = Math.min(this.reconnectDelay * 2, this.maxReconnectDelay);
      this.connect();
    }, this.reconnectDelay);
  }

  disconnect() {
    console.log(`Closing intentional WebSocket channel for Camera ID: ${this.cameraId}`);
    this.isClosedIntentional = true;
    clearTimeout(this.reconnectTimer);
    if (this.socket) {
      this.socket.close();
    }
  }
}
