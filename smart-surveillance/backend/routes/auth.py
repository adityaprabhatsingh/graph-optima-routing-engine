from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from backend.database import get_db, settings
from backend.models.user import User
from backend.schemas import LoginRequest, TokenResponse, UserOut
from backend.utils.security import (
    create_access_token,
    get_password_hash,
    verify_password,
    get_current_user
)
from backend.utils.rate_limiter import auth_rate_limiter

router = APIRouter(prefix="/auth", tags=["Authentication"])

@router.post("/login", response_model=TokenResponse, dependencies=[Depends(auth_rate_limiter)])
async def login(response: Response, credentials: LoginRequest, db: Session = Depends(get_db)):
    # Query the user
    user = db.query(User).filter(User.username == credentials.username).first()
    
    if not user or not verify_password(credentials.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password credentials."
        )
    
    # Create the access token
    access_token = create_access_token(data={"sub": user.username, "role": user.role})
    
    # Write the token to an httpOnly cookie
    response.set_cookie(
        key="access_token",
        value=access_token,
        httponly=True,
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        expires=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        samesite="lax",
        secure=False,  # Set to True in production (HTTPS)
        path="/"
    )
    
    return {"access_token": access_token, "token_type": "bearer"}

@router.post("/logout")
async def logout(response: Response):
    # Clear httpOnly access token cookie
    response.delete_cookie(
        key="access_token",
        path="/",
        samesite="lax"
    )
    return {"status": "success", "message": "Successfully logged out and session cleared."}

@router.get("/me", response_model=UserOut)
async def get_me(current_user: User = Depends(get_current_user)):
    return current_user
