"""Backend-only subscription & billing provider abstraction (Pesapal v3 + Dev fallback).

IMPORTANT: Payment provider names (e.g. Pesapal) remain strictly on the backend and
are never exposed in frontend-facing API payloads.
"""

from __future__ import annotations

import uuid
from abc import ABC, abstractmethod
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Any

import httpx
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.entities import PaymentTransaction, Subscription, User, Workspace

PLANS: dict[str, dict[str, Any]] = {
    "free": {
        "code": "free",
        "name": "Free",
        "monthly_price_usd": 0.0,
        "monthly_analysis_limit": 10,
        "features": [
            "10 creative autopsies / month",
            "Image & copy diagnostics",
            "10-dimension Ad Health Score",
            "Basic PDF reports",
        ],
    },
    "pro": {
        "code": "pro",
        "name": "Pro",
        "monthly_price_usd": 19.0,
        "monthly_analysis_limit": 100,
        "features": [
            "100 creative autopsies / month",
            "Video timestamp diagnostics",
            "AI Improvement Studio & Hook Lab",
            "Performance CSV imports & A/B Lab",
            "Shareable PDF reports",
        ],
    },
    "agency": {
        "code": "agency",
        "name": "Agency",
        "monthly_price_usd": 79.0,
        "monthly_analysis_limit": 500,
        "features": [
            "500 creative autopsies / month",
            "Multiple client workspaces",
            "White-label agency PDF reports",
            "Competitor intelligence & Creative Battle",
            "Team roles & shared links",
        ],
    },
    "business": {
        "code": "business",
        "name": "Business",
        "monthly_price_usd": 149.0,
        "monthly_analysis_limit": 2000,
        "features": [
            "2,000 creative autopsies / month",
            "Priority background processing",
            "Unlimited team collaborators",
            "Extended historical intelligence",
            "Dedicated audit & compliance logs",
        ],
    },
}


@dataclass
class CheckoutSessionResult:
    merchant_reference: str
    provider_order_tracking_id: str | None
    checkout_url: str | None
    status: str  # pending | dev_simulation_required
    mode: str  # live | development
    message: str


class BillingProvider(ABC):
    provider_key: str

    @abstractmethod
    def initiate_checkout(
        self,
        *,
        merchant_reference: str,
        amount: float,
        currency: str,
        description: str,
        user_email: str,
        user_name: str,
    ) -> CheckoutSessionResult:
        raise NotImplementedError

    @abstractmethod
    def verify_transaction(self, order_tracking_id: str) -> dict[str, Any]:
        raise NotImplementedError


class PesapalBillingProvider(BillingProvider):
    """Backend-only Pesapal v3 REST API integration."""

    provider_key = "pesapal"

    def __init__(self) -> None:
        self.settings = get_settings()
        self.base_url = self.settings.PESAPAL_BASE_URL.rstrip("/")

    def _get_auth_token(self) -> str:
        url = f"{self.base_url}/api/Auth/RequestToken"
        payload = {
            "consumer_key": self.settings.PESAPAL_CONSUMER_KEY,
            "consumer_secret": self.settings.PESAPAL_CONSUMER_SECRET,
        }
        with httpx.Client(timeout=15.0) as client:
            resp = client.post(url, json=payload, headers={"Accept": "application/json"})
            resp.raise_for_status()
            data = resp.json()
            token = data.get("token")
            if not token:
                raise RuntimeError("Payment gateway authentication did not return a bearer token.")
            return token

    def _ensure_ipn_id(self, token: str) -> str:
        if self.settings.PESAPAL_IPN_ID:
            return self.settings.PESAPAL_IPN_ID

        url = f"{self.base_url}/api/URLSetup/RegisterIPN"
        headers = {"Authorization": f"Bearer {token}", "Accept": "application/json"}
        payload = {
            "url": self.settings.PESAPAL_IPN_URL,
            "ipn_notification_type": "POST",
        }
        with httpx.Client(timeout=15.0) as client:
            resp = client.post(url, json=payload, headers=headers)
            resp.raise_for_status()
            data = resp.json()
            ipn_id = data.get("ipn_id")
            if not ipn_id:
                raise RuntimeError("Payment gateway IPN registration failed.")
            return ipn_id

    def initiate_checkout(
        self,
        *,
        merchant_reference: str,
        amount: float,
        currency: str,
        description: str,
        user_email: str,
        user_name: str,
    ) -> CheckoutSessionResult:
        token = self._get_auth_token()
        ipn_id = self._ensure_ipn_id(token)

        name_parts = user_name.strip().split(" ", 1)
        first_name = name_parts[0] if name_parts else "Customer"
        last_name = name_parts[1] if len(name_parts) > 1 else "Account"

        url = f"{self.base_url}/api/Transactions/SubmitOrderRequest"
        headers = {"Authorization": f"Bearer {token}", "Accept": "application/json"}
        payload = {
            "id": merchant_reference,
            "currency": currency.upper(),
            "amount": round(amount, 2),
            "description": description[:100],
            "callback_url": self.settings.PESAPAL_CALLBACK_URL,
            "notification_id": ipn_id,
            "billing_address": {
                "email_address": user_email,
                "first_name": first_name,
                "last_name": last_name,
            },
        }
        with httpx.Client(timeout=20.0) as client:
            resp = client.post(url, json=payload, headers=headers)
            resp.raise_for_status()
            data = resp.json()

        return CheckoutSessionResult(
            merchant_reference=merchant_reference,
            provider_order_tracking_id=data.get("order_tracking_id"),
            checkout_url=data.get("redirect_url"),
            status="pending",
            mode="live",
            message="Secure checkout session created. Redirect to complete payment.",
        )

    def verify_transaction(self, order_tracking_id: str) -> dict[str, Any]:
        token = self._get_auth_token()
        url = f"{self.base_url}/api/Transactions/GetTransactionStatus"
        headers = {"Authorization": f"Bearer {token}", "Accept": "application/json"}
        with httpx.Client(timeout=15.0) as client:
            resp = client.get(url, params={"orderTrackingId": order_tracking_id}, headers=headers)
            resp.raise_for_status()
            data = resp.json()

        status_desc = str(data.get("payment_status_description", "")).upper()
        normalized = "completed" if status_desc == "COMPLETED" else (
            "failed" if status_desc in {"FAILED", "INVALID", "REVERSED"} else "pending"
        )
        return {
            "normalized_status": normalized,
            "raw_status": status_desc or "UNKNOWN",
            "merchant_reference": data.get("merchant_reference"),
        }


class DevelopmentBillingProvider(BillingProvider):
    """Development-only fallback when live payment credentials are not configured."""

    provider_key = "dev"

    def initiate_checkout(
        self,
        *,
        merchant_reference: str,
        amount: float,
        currency: str,
        description: str,
        user_email: str,
        user_name: str,
    ) -> CheckoutSessionResult:
        return CheckoutSessionResult(
            merchant_reference=merchant_reference,
            provider_order_tracking_id=f"dev_trk_{uuid.uuid4().hex[:12]}",
            checkout_url=None,
            status="dev_simulation_required",
            mode="development",
            message=(
                "Live payment gateway credentials are not configured in this environment. "
                "No real charge was made; use the development-only confirmation endpoint to test plan upgrades locally."
            ),
        )

    def verify_transaction(self, order_tracking_id: str) -> dict[str, Any]:
        return {
            "normalized_status": "pending",
            "raw_status": "DEV_PENDING",
            "merchant_reference": None,
        }


def get_billing_provider() -> BillingProvider:
    settings = get_settings()
    has_pesapal_creds = bool(settings.PESAPAL_CONSUMER_KEY and settings.PESAPAL_CONSUMER_SECRET)
    if settings.BILLING_PROVIDER == "pesapal" or (settings.BILLING_PROVIDER == "auto" and has_pesapal_creds):
        return PesapalBillingProvider()
    return DevelopmentBillingProvider()


def get_or_create_subscription(db: Session, workspace_id: str) -> Subscription:
    sub = db.query(Subscription).filter(Subscription.workspace_id == workspace_id).first()
    if not sub:
        sub = Subscription(
            workspace_id=workspace_id,
            plan_code="free",
            status="active",
            monthly_analysis_limit=PLANS["free"]["monthly_analysis_limit"],
            analyses_used_this_period=0,
        )
        db.add(sub)
        db.flush()
    return sub


def create_plan_checkout(
    db: Session,
    workspace: Workspace,
    user: User,
    plan_code: str,
    currency: str = "USD",
) -> tuple[PaymentTransaction, CheckoutSessionResult]:
    if plan_code not in PLANS:
        raise ValueError(f"Unknown subscription plan: {plan_code}")

    plan = PLANS[plan_code]
    sub = get_or_create_subscription(db, workspace.id)

    # Free downgrade happens immediately with no payment required
    if plan_code == "free":
        sub.plan_code = "free"
        sub.status = "active"
        sub.monthly_analysis_limit = plan["monthly_analysis_limit"]
        db.commit()
        tx = PaymentTransaction(
            workspace_id=workspace.id,
            merchant_reference=f"ADA-FREE-{uuid.uuid4().hex[:10].upper()}",
            provider_order_tracking_id=None,
            provider_name="internal",
            plan_code="free",
            amount=0.0,
            currency=currency.upper(),
            status="completed",
            raw_provider_status="FREE_TIER",
        )
        db.add(tx)
        db.commit()
        return tx, CheckoutSessionResult(
            merchant_reference=tx.merchant_reference,
            provider_order_tracking_id=None,
            checkout_url=None,
            status="completed",
            mode="live",
            message="Workspace switched to the Free plan.",
        )

    provider = get_billing_provider()
    merchant_ref = f"ADA-{workspace.id[:8].upper()}-{uuid.uuid4().hex[:10].upper()}"
    result = provider.initiate_checkout(
        merchant_reference=merchant_ref,
        amount=float(plan["monthly_price_usd"]),
        currency=currency.upper(),
        description=f"AdAutopsy {plan['name']} Monthly Plan",
        user_email=user.email,
        user_name=user.full_name,
    )

    tx = PaymentTransaction(
        workspace_id=workspace.id,
        merchant_reference=merchant_ref,
        provider_order_tracking_id=result.provider_order_tracking_id,
        provider_name=provider.provider_key,
        plan_code=plan_code,
        amount=float(plan["monthly_price_usd"]),
        currency=currency.upper(),
        status="pending",
        raw_provider_status=result.status.upper(),
    )
    db.add(tx)
    db.commit()
    db.refresh(tx)
    return tx, result


def apply_completed_transaction(db: Session, tx: PaymentTransaction) -> Subscription:
    plan = PLANS.get(tx.plan_code, PLANS["pro"])
    sub = get_or_create_subscription(db, tx.workspace_id)
    sub.plan_code = plan["code"]
    sub.status = "active"
    sub.monthly_analysis_limit = plan["monthly_analysis_limit"]
    sub.current_period_start = datetime.now(timezone.utc)
    sub.current_period_end = datetime.now(timezone.utc) + timedelta(days=30)
    sub.provider_subscription_ref = tx.provider_order_tracking_id or tx.merchant_reference
    tx.status = "completed"
    db.commit()
    db.refresh(sub)
    return sub
