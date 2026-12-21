"""Authentication endpoints: register, login, Google OAuth, refresh, logout, me."""

from __future__ import annotations

import re
import secrets
import uuid
from urllib.parse import urlencode

import httpx
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, record_audit
from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import (
    create_access_token,
    create_oauth_state_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_oauth_state_token,
    verify_password,
)
from app.models.entities import Subscription, User, Workspace, WorkspaceMember
from app.schemas.schemas import (
    AuthResponse,
    GoogleOAuthCallbackRequest,
    GoogleOAuthConfigResponse,
    GoogleOAuthStartResponse,
    LoginRequest,
    RefreshRequest,
    RegisterRequest,
    UserOut,
)
from app.services.billing_service import PLANS

GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo"

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _slugify(name: str) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-") or "workspace"
    return f"{base}-{uuid.uuid4().hex[:6]}"


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)) -> AuthResponse:
    existing = db.query(User).filter(User.email == payload.email.lower()).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email is already registered.")

    user = User(
        email=payload.email.lower(),
        full_name=payload.full_name.strip(),
        password_hash=hash_password(payload.password),
    )
    db.add(user)
    db.flush()

    ws_name = payload.workspace_name.strip() if payload.workspace_name else f"{user.full_name}'s Workspace"
    workspace = Workspace(name=ws_name, slug=_slugify(ws_name), workspace_type="brand")
    db.add(workspace)
    db.flush()

    db.add(WorkspaceMember(workspace_id=workspace.id, user_id=user.id, role="owner"))
    db.add(
        Subscription(
            workspace_id=workspace.id,
            plan_code="free",
            status="active",
            monthly_analysis_limit=PLANS["free"]["monthly_analysis_limit"],
        )
    )
    record_audit(db, action="user.registered", resource_type="user", resource_id=user.id, workspace_id=workspace.id, user_id=user.id)
    db.commit()
    db.refresh(user)

    return AuthResponse(
        access_token=create_access_token(user.id),
        refresh_token=create_refresh_token(user.id),
        user=UserOut.model_validate(user),
        default_workspace_id=workspace.id,
    )


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> AuthResponse:
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password.")
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is disabled.")

    membership = db.query(WorkspaceMember).filter(WorkspaceMember.user_id == user.id).first()
    record_audit(db, action="user.login", resource_type="user", resource_id=user.id, user_id=user.id)
    db.commit()

    return AuthResponse(
        access_token=create_access_token(user.id),
        refresh_token=create_refresh_token(user.id),
        user=UserOut.model_validate(user),
        default_workspace_id=membership.workspace_id if membership else None,
    )


@router.post("/refresh", response_model=AuthResponse)
def refresh_token(payload: RefreshRequest, db: Session = Depends(get_db)) -> AuthResponse:
    decoded = decode_token(payload.refresh_token)
    if not decoded or decoded.get("type") != "refresh" or not decoded.get("sub"):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token.")

    user = db.query(User).filter(User.id == decoded["sub"], User.is_active.is_(True)).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found.")

    membership = db.query(WorkspaceMember).filter(WorkspaceMember.user_id == user.id).first()
    return AuthResponse(
        access_token=create_access_token(user.id),
        refresh_token=create_refresh_token(user.id),
        user=UserOut.model_validate(user),
        default_workspace_id=membership.workspace_id if membership else None,
    )


@router.post("/logout")
def logout(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict[str, str]:
    record_audit(db, action="user.logout", resource_type="user", resource_id=current_user.id, user_id=current_user.id)
    db.commit()
    return {"status": "logged_out"}


@router.get("/me", response_model=UserOut)
def me(current_user: User = Depends(get_current_user)) -> UserOut:
    return UserOut.model_validate(current_user)


def _fetch_google_profile(code: str) -> dict[str, object]:
    settings = get_settings()
    with httpx.Client(timeout=15.0) as client:
        token_resp = client.post(
            GOOGLE_TOKEN_URL,
            data={
                "code": code,
                "client_id": settings.GOOGLE_CLIENT_ID,
                "client_secret": settings.GOOGLE_CLIENT_SECRET,
                "redirect_uri": settings.GOOGLE_REDIRECT_URI,
                "grant_type": "authorization_code",
            },
        )
        if token_resp.status_code != 200:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Failed to exchange Google authorization code.",
            )
        google_access_token = token_resp.json().get("access_token")
        if not google_access_token:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Google did not return an access token.",
            )

        profile_resp = client.get(
            GOOGLE_USERINFO_URL,
            headers={"Authorization": f"Bearer {google_access_token}"},
        )
        if profile_resp.status_code != 200:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Unable to fetch Google account profile.",
            )
        return profile_resp.json()


@router.get("/google/config", response_model=GoogleOAuthConfigResponse)
def google_oauth_config() -> GoogleOAuthConfigResponse:
    settings = get_settings()
    return GoogleOAuthConfigResponse(enabled=settings.google_oauth_enabled)


@router.get("/google/start", response_model=GoogleOAuthStartResponse)
def google_oauth_start() -> GoogleOAuthStartResponse:
    settings = get_settings()
    if not settings.google_oauth_enabled:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Google Sign-In is not configured yet. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in the backend environment.",
        )

    state = create_oauth_state_token("google", secrets.token_urlsafe(24))
    params = urlencode(
        {
            "client_id": settings.GOOGLE_CLIENT_ID,
            "redirect_uri": settings.GOOGLE_REDIRECT_URI,
            "response_type": "code",
            "scope": "openid email profile",
            "state": state,
            "prompt": "select_account",
        }
    )
    return GoogleOAuthStartResponse(authorization_url=f"{GOOGLE_AUTH_URL}?{params}")


@router.post("/google/callback", response_model=AuthResponse)
def google_oauth_callback(
    payload: GoogleOAuthCallbackRequest,
    db: Session = Depends(get_db),
) -> AuthResponse:
    settings = get_settings()
    if not settings.google_oauth_enabled:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Google Sign-In is not configured.",
        )

    if not verify_oauth_state_token(payload.state, "google"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired Google sign-in state. Please try again.",
        )

    profile = _fetch_google_profile(payload.code)
    email = str(profile.get("email") or "").strip().lower()
    email_verified = bool(profile.get("email_verified", False))
    if not email or not email_verified:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Google account must have a verified email address.",
        )

    full_name = str(profile.get("name") or email.split("@")[0]).strip()[:120]
    user = db.query(User).filter(User.email == email).first()

    if user:
        if not user.is_active:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is disabled.")
        membership = db.query(WorkspaceMember).filter(WorkspaceMember.user_id == user.id).first()
        default_workspace_id = membership.workspace_id if membership else None
        record_audit(
            db,
            action="user.google_login",
            resource_type="user",
            resource_id=user.id,
            workspace_id=default_workspace_id,
            user_id=user.id,
        )
        db.commit()
    else:
        user = User(
            email=email,
            full_name=full_name,
            password_hash=hash_password(secrets.token_urlsafe(32)),
        )
        db.add(user)
        db.flush()

        ws_name = f"{full_name}'s Workspace"
        workspace = Workspace(name=ws_name, slug=_slugify(ws_name), workspace_type="brand")
        db.add(workspace)
        db.flush()

        db.add(WorkspaceMember(workspace_id=workspace.id, user_id=user.id, role="owner"))
        db.add(
            Subscription(
                workspace_id=workspace.id,
                plan_code="free",
                status="active",
                monthly_analysis_limit=PLANS["free"]["monthly_analysis_limit"],
            )
        )
        default_workspace_id = workspace.id
        record_audit(
            db,
            action="user.google_registered",
            resource_type="user",
            resource_id=user.id,
            workspace_id=workspace.id,
            user_id=user.id,
        )
        db.commit()
        db.refresh(user)

    return AuthResponse(
        access_token=create_access_token(user.id),
        refresh_token=create_refresh_token(user.id),
        user=UserOut.model_validate(user),
        default_workspace_id=default_workspace_id,
    )
