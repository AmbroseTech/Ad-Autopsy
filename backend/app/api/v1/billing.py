"""Subscription & billing endpoints.

Payment gateway details (e.g. Pesapal) are handled exclusively in the backend service
and webhook handler — never exposed in frontend-facing API responses.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, record_audit, require_workspace_member
from app.core.config import get_settings
from app.core.database import get_db
from app.models.entities import PaymentTransaction, User
from app.schemas.schemas import (
    CheckoutPublicResponse,
    CheckoutRequest,
    DevConfirmCheckoutRequest,
    SubscriptionOut,
)
from app.services.billing_service import (
    PLANS,
    apply_completed_transaction,
    create_plan_checkout,
    get_billing_provider,
    get_or_create_subscription,
)

router = APIRouter(prefix="/billing", tags=["Billing & Subscriptions"])


@router.get("/plans")
def list_plans():
    return {"plans": list(PLANS.values())}


@router.get("/subscription", response_model=SubscriptionOut)
def get_subscription(
    workspace_id: str = Query(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_workspace_member(workspace_id, current_user, db)
    sub = get_or_create_subscription(db, workspace_id)
    db.commit()
    plan_meta = PLANS.get(sub.plan_code, PLANS["free"])
    return SubscriptionOut(
        workspace_id=sub.workspace_id,
        plan_code=sub.plan_code,
        plan_name=plan_meta["name"],
        status=sub.status,
        monthly_analysis_limit=sub.monthly_analysis_limit,
        analyses_used_this_period=sub.analyses_used_this_period,
        current_period_start=sub.current_period_start,
        current_period_end=sub.current_period_end,
    )


@router.post("/checkout", response_model=CheckoutPublicResponse)
def start_checkout(
    payload: CheckoutRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ws, _ = require_workspace_member(payload.workspace_id, current_user, db, allowed_roles={"owner", "admin"})
    try:
        tx, result = create_plan_checkout(db, ws, current_user, payload.plan_code, payload.currency)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Payment checkout could not be initiated. Please retry shortly.",
        ) from exc

    record_audit(
        db,
        action="billing.checkout_initiated",
        resource_type="payment_transaction",
        resource_id=tx.id,
        workspace_id=ws.id,
        user_id=current_user.id,
        details={"plan_code": payload.plan_code, "mode": result.mode},
    )
    db.commit()

    return CheckoutPublicResponse(
        merchant_reference=result.merchant_reference,
        checkout_url=result.checkout_url,
        status=result.status,
        mode=result.mode,
        message=result.message,
    )


@router.post("/dev-confirm", response_model=SubscriptionOut)
def confirm_dev_checkout(
    payload: DevConfirmCheckoutRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Development-only endpoint to simulate a verified payment callback locally."""
    settings = get_settings()
    if settings.APP_ENV == "production":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Disabled in production.")

    require_workspace_member(payload.workspace_id, current_user, db, allowed_roles={"owner", "admin"})
    tx = (
        db.query(PaymentTransaction)
        .filter(
            PaymentTransaction.workspace_id == payload.workspace_id,
            PaymentTransaction.merchant_reference == payload.merchant_reference,
            PaymentTransaction.provider_name == "dev",
        )
        .first()
    )
    if not tx:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Development checkout session not found.")

    sub = apply_completed_transaction(db, tx)
    plan_meta = PLANS.get(sub.plan_code, PLANS["free"])
    return SubscriptionOut(
        workspace_id=sub.workspace_id,
        plan_code=sub.plan_code,
        plan_name=plan_meta["name"],
        status=sub.status,
        monthly_analysis_limit=sub.monthly_analysis_limit,
        analyses_used_this_period=sub.analyses_used_this_period,
        current_period_start=sub.current_period_start,
        current_period_end=sub.current_period_end,
    )


@router.post("/webhooks/provider")
async def payment_provider_webhook(request: Request, db: Session = Depends(get_db)):
    """Backend IPN / webhook callback for payment provider verification."""
    body = {}
    try:
        body = await request.json()
    except Exception:
        pass

    order_tracking_id = (
        body.get("OrderTrackingId")
        or body.get("order_tracking_id")
        or request.query_params.get("OrderTrackingId")
    )
    merchant_ref = (
        body.get("OrderMerchantReference")
        or body.get("merchant_reference")
        or request.query_params.get("OrderMerchantReference")
    )

    if not order_tracking_id and not merchant_ref:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Missing transaction reference.")

    q = db.query(PaymentTransaction)
    tx = (
        q.filter(PaymentTransaction.provider_order_tracking_id == order_tracking_id).first()
        if order_tracking_id
        else q.filter(PaymentTransaction.merchant_reference == merchant_ref).first()
    )
    if not tx:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transaction not found.")

    provider = get_billing_provider()
    verification = provider.verify_transaction(order_tracking_id or tx.provider_order_tracking_id or "")
    tx.raw_provider_status = verification.get("raw_status")

    if verification.get("normalized_status") == "completed":
        apply_completed_transaction(db, tx)
    elif verification.get("normalized_status") == "failed":
        tx.status = "failed"
        db.commit()
    else:
        db.commit()

    return {
        "orderNotificationType": body.get("OrderNotificationType", "IPNCHANGE"),
        "orderTrackingId": order_tracking_id or tx.provider_order_tracking_id,
        "orderMerchantReference": tx.merchant_reference,
        "status": 200,
    }
