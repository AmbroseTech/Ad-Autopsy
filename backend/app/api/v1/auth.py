"""Authentication endpoints: register, login, refresh, logout, me."""

from __future__ import annotations

import re
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, record_audit
from app.core.database import get_db
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.models.entities import Subscription, User, Workspace, WorkspaceMember
from app.schemas.schemas import AuthResponse, LoginRequest, RefreshRequest, RegisterRequest, UserOut
from app.services.billing_service import PLANS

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
