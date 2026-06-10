import time
from collections import defaultdict
from fastapi import Request, HTTPException, status

class RateLimiter:
    def __init__(self, requests_limit: int = 5, window_seconds: int = 60):
        self.requests_limit = requests_limit
        self.window_seconds = window_seconds
        # Maps client IP string to list of float timestamps
        self.history = defaultdict(list)

    def __call__(self, request: Request):
        # Fallback to local identifier if client metadata is missing
        client_ip = request.client.host if request.client else "127.0.0.1"
        now = time.time()
        
        # Keep only timestamps that fall within the tracking window
        self.history[client_ip] = [
            ts for ts in self.history[client_ip]
            if now - ts < self.window_seconds
        ]
        
        if len(self.history[client_ip]) >= self.requests_limit:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Brute-force protection: Too many requests on authentication routes. Please try again in a minute.",
            )
            
        self.history[client_ip].append(now)

# Instance for authentication rate limiting
auth_rate_limiter = RateLimiter(requests_limit=5, window_seconds=60)
