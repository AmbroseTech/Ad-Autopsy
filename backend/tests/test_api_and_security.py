"""End-to-end backend tests covering auth, isolation, SSRF, autopsy engine, reports, and billing."""

from __future__ import annotations

import io
import uuid
from unittest.mock import patch

from PIL import Image

from app.core.ssrf import SSRFError, validate_external_url
from app.services.billing_service import PesapalBillingProvider
from app.services.performance_service import evaluate_ab_significance, parse_performance_csv


def _make_png_bytes(width: int = 1080, height: int = 1080) -> bytes:
    img = Image.new("RGB", (width, height), (20, 30, 60))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def _register_user(client, prefix: str = "user"):
    email = f"{prefix}_{uuid.uuid4().hex[:8]}@example.com"
    res = client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "full_name": f"Test {prefix}",
            "password": "StrongPassword123!",
            "workspace_name": f"{prefix} Studio",
        },
    )
    assert res.status_code == 201, res.text
    data = res.json()
    return data["access_token"], data["default_workspace_id"], email


def test_health_and_security_headers(client):
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"
    assert resp.headers["X-Content-Type-Options"] == "nosniff"
    assert resp.headers["X-Frame-Options"] == "DENY"


def test_ssrf_defense_blocks_internal_targets():
    blocked_urls = [
        "http://localhost:8000/admin",
        "http://127.0.0.1/secret",
        "http://169.254.169.254/latest/meta-data/",
        "http://10.0.0.5/internal",
        "http://192.168.1.1/",
        "http://postgres:5432/",
        "file:///etc/passwd",
        "ftp://example.com/file",
    ]
    for bad in blocked_urls:
        try:
            validate_external_url(bad, resolve_dns=False)
            raise AssertionError(f"SSRF validator should have blocked {bad}")
        except SSRFError:
            pass

    assert validate_external_url("https://example.com/landing", resolve_dns=False) == "https://example.com/landing"


def test_full_autopsy_workflow_and_workspace_isolation(client):
    token_a, ws_a, _ = _register_user(client, "alice")
    token_b, _ws_b, _ = _register_user(client, "bob")
    headers_a = {"Authorization": f"Bearer {token_a}"}
    headers_b = {"Authorization": f"Bearer {token_b}"}

    # Bob cannot access Alice's workspace
    forbidden = client.get(f"/api/v1/workspaces/{ws_a}", headers=headers_b)
    assert forbidden.status_code == 403

    # Alice uploads a creative with an SSRF URL -> rejected
    bad_upload = client.post(
        "/api/v1/creatives",
        headers=headers_a,
        data={
            "workspace_id": ws_a,
            "title": "Bad URL Test",
            "landing_page_url": "http://169.254.169.254/latest/meta-data/",
        },
    )
    assert bad_upload.status_code == 400

    # Alice uploads a valid PNG creative
    png = _make_png_bytes(1080, 1080)
    up = client.post(
        "/api/v1/creatives",
        headers=headers_a,
        data={
            "workspace_id": ws_a,
            "title": "Launch Ad Meta 1:1",
            "platform": "meta",
            "headline": "Save 5 hours every week with automated ad audits",
            "primary_text": "Trusted by 400+ marketers. Backed by a 30-day guarantee.",
            "cta_text": "Start Free Audit",
            "target_audience": "SaaS growth marketers",
            "landing_page_url": "https://example.com/audit",
        },
        files={"file": ("ad.png", png, "image/png")},
    )
    assert up.status_code == 201, up.text
    creative = up.json()
    assert creative["media_metadata"]["width"] == 1080

    # Run deterministic autopsy
    an = client.post(
        "/api/v1/analyses?sync=true",
        headers=headers_a,
        json={"workspace_id": ws_a, "creative_id": creative["id"]},
    )
    assert an.status_code == 201, an.text
    analysis = an.json()
    assert analysis["status"] == "completed"
    assert len(analysis["scores"]) == 10
    assert len(analysis["findings"]) >= 1
    assert 0 <= analysis["overall_score"] <= 100

    # Bob cannot read Alice's analysis
    assert client.get(f"/api/v1/analyses/{analysis['id']}", headers=headers_b).status_code == 403

    # Generate & save variations
    vars_res = client.post(
        f"/api/v1/creatives/{creative['id']}/variations",
        headers=headers_a,
        json={},
    )
    assert vars_res.status_code == 201
    variations = vars_res.json()
    assert len(variations) == 5

    saved = client.patch(
        f"/api/v1/variations/{variations[0]['id']}/save?saved=true",
        headers=headers_a,
    )
    assert saved.status_code == 200
    assert saved.json()["is_saved"] is True

    # Generate PDF report, download, share, view publicly, and revoke
    rep_res = client.post(
        "/api/v1/reports",
        headers=headers_a,
        json={
            "workspace_id": ws_a,
            "analysis_id": analysis["id"],
            "agency_white_label": True,
            "client_name": "Acme Corp",
        },
    )
    assert rep_res.status_code == 201, rep_res.text
    report_id = rep_res.json()["id"]

    pdf_res = client.get(f"/api/v1/reports/{report_id}/download", headers=headers_a)
    assert pdf_res.status_code == 200
    assert pdf_res.headers["content-type"] == "application/pdf"
    assert pdf_res.content[:4] == b"%PDF"

    share_res = client.post(f"/api/v1/reports/{report_id}/share", headers=headers_a)
    assert share_res.status_code == 201
    share_id = share_res.json()["id"]
    token = share_res.json()["share_token"]

    pub = client.get(f"/api/v1/public/reports/{token}")
    assert pub.status_code == 200
    assert "workspace_id" not in pub.text

    rev = client.delete(f"/api/v1/reports/{report_id}/shares/{share_id}", headers=headers_a)
    assert rev.status_code == 204
    assert client.get(f"/api/v1/public/reports/{token}").status_code == 404


def test_csv_performance_and_ab_significance():
    csv_data = (
        "creative_label,platform,date,impressions,clicks,conversions,spend,revenue\n"
        "Ad A,meta,2026-12-01,10000,250,25,200,1000\n"
    )
    rows = parse_performance_csv(csv_data)
    assert len(rows) == 1
    assert rows[0]["ctr"] == 2.5
    assert rows[0]["cpc"] == 0.8
    assert rows[0]["cpm"] == 20.0
    assert rows[0]["cvr"] == 10.0
    assert rows[0]["roas"] == 5.0

    sig = evaluate_ab_significance(10000, 100, 10000, 260)
    assert sig["is_significant"] is True
    assert sig["p_value"] < 0.05


def test_billing_dev_flow_and_no_provider_brand_leak(client):
    token, ws_id, _ = _register_user(client, "billing")
    headers = {"Authorization": f"Bearer {token}"}

    plans_res = client.get("/api/v1/billing/plans")
    assert plans_res.status_code == 200
    assert "pesapal" not in plans_res.text.lower()

    checkout = client.post(
        "/api/v1/billing/checkout",
        headers=headers,
        json={"workspace_id": ws_id, "plan_code": "pro", "currency": "USD"},
    )
    assert checkout.status_code == 200, checkout.text
    body = checkout.json()
    assert "pesapal" not in checkout.text.lower()
    assert body["mode"] == "development"

    confirmed = client.post(
        "/api/v1/billing/dev-confirm",
        headers=headers,
        json={"workspace_id": ws_id, "merchant_reference": body["merchant_reference"]},
    )
    assert confirmed.status_code == 200
    assert confirmed.json()["plan_code"] == "pro"
    assert confirmed.json()["monthly_analysis_limit"] == 100


def test_pesapal_backend_provider_checkout_and_verify():
    provider = PesapalBillingProvider()
    with (
        patch.object(provider, "_get_auth_token", return_value="fake-jwt-token"),
        patch.object(provider, "_ensure_ipn_id", return_value="ipn-123"),
        patch("httpx.Client.post") as mock_post,
        patch("httpx.Client.get") as mock_get,
    ):
        mock_post.return_value.raise_for_status = lambda: None
        mock_post.return_value.json = lambda: {
            "order_tracking_id": "trk-999",
            "redirect_url": "https://pay.pesapal.com/iframe/PesapalIframe3/Index?OrderTrackingId=trk-999",
        }
        res = provider.initiate_checkout(
            merchant_reference="ADA-TEST-1",
            amount=19.0,
            currency="USD",
            description="AdAutopsy Pro Monthly Plan",
            user_email="buyer@example.com",
            user_name="Jane Doe",
        )
        assert res.provider_order_tracking_id == "trk-999"
        assert res.mode == "live"
        assert res.checkout_url is not None

        mock_get.return_value.raise_for_status = lambda: None
        mock_get.return_value.json = lambda: {
            "payment_status_description": "Completed",
            "merchant_reference": "ADA-TEST-1",
        }
        status_res = provider.verify_transaction("trk-999")
        assert status_res["normalized_status"] == "completed"


def test_variation_promote_to_experiment_and_performance_correlations(client):
    token, ws_id, _ = _register_user(client, "corr")
    headers = {"Authorization": f"Bearer {token}"}

    # Create two creatives (one strong, one weak)
    c1 = client.post(
        "/api/v1/creatives",
        headers=headers,
        data={
            "workspace_id": ws_id,
            "title": "Strong Ad A",
            "creative_type": "text",
            "platform": "meta",
            "headline": "Why 10,000 teams save 8 hours weekly with automated reporting",
            "primary_text": "Cut manual reporting time by 70% with verified dashboards and a 60-day guarantee.",
            "cta_text": "Start Free Trial",
            "target_audience": "SaaS CFOs",
        },
    )
    assert c1.status_code == 201, c1.text
    c1_id = c1.json()["id"]

    c2 = client.post(
        "/api/v1/creatives",
        headers=headers,
        data={
            "workspace_id": ws_id,
            "title": "Weak Ad B",
            "creative_type": "text",
            "platform": "meta",
            "headline": "Introducing our new modern solution for everyone",
            "primary_text": "We made a product.",
            "cta_text": "More Info",
        },
    )
    assert c2.status_code == 201, c2.text
    c2_id = c2.json()["id"]

    # Run analyses on both
    assert client.post("/api/v1/analyses", headers=headers, json={"workspace_id": ws_id, "creative_id": c1_id}).status_code == 201
    assert client.post("/api/v1/analyses", headers=headers, json={"workspace_id": ws_id, "creative_id": c2_id}).status_code == 201

    # Generate 5 variations and promote the first to an A/B experiment
    vars_res = client.post(f"/api/v1/creatives/{c2_id}/variations", headers=headers, json={})
    assert vars_res.status_code == 201
    assert len(vars_res.json()) >= 5
    first_var_id = vars_res.json()[0]["id"]

    promo_res = client.post(f"/api/v1/variations/{first_var_id}/promote-experiment", headers=headers)
    assert promo_res.status_code == 201, promo_res.text
    promo_exp = promo_res.json()
    assert len(promo_exp["variants"]) == 2

    # Upload real CSV performance matching both creatives
    csv_bytes = (
        b"creative_label,platform,date,impressions,clicks,conversions,spend,revenue\n"
        b"Strong Ad A,meta,2026-12-01,20000,600,60,400,2400\n"
        b"Weak Ad B,meta,2026-12-01,20000,140,8,400,320\n"
    )
    imp_res = client.post(
        "/api/v1/performance/imports",
        headers=headers,
        data={"workspace_id": ws_id, "source_name": "Test CSV", "currency": "USD"},
        files={"file": ("perf.csv", csv_bytes, "text/csv")},
    )
    assert imp_res.status_code == 201, imp_res.text

    corr_res = client.get(f"/api/v1/performance/correlations?workspace_id={ws_id}", headers=headers)
    assert corr_res.status_code == 200, corr_res.text
    corr = corr_res.json()
    assert corr["has_correlations"] is True
    assert corr["matched_count"] == 2
    assert corr["matched_creatives"][0]["title"] == "Strong Ad A"
    assert len(corr["dimension_learnings"]) >= 1


def test_google_oauth_flow(client, monkeypatch):
    from urllib.parse import parse_qs, urlparse

    from app.api.v1 import auth as auth_module
    from app.core.config import get_settings

    settings = get_settings()

    # Unconfigured by default -> config reports disabled and start returns 503
    monkeypatch.setattr(settings, "GOOGLE_CLIENT_ID", "")
    monkeypatch.setattr(settings, "GOOGLE_CLIENT_SECRET", "")
    assert client.get("/api/v1/auth/google/config").json() == {"enabled": False}
    assert client.get("/api/v1/auth/google/start").status_code == 503

    # Configured -> returns valid Google authorization URL with signed state token
    monkeypatch.setattr(settings, "GOOGLE_CLIENT_ID", "test-google-client-id")
    monkeypatch.setattr(settings, "GOOGLE_CLIENT_SECRET", "test-google-secret")
    assert client.get("/api/v1/auth/google/config").json() == {"enabled": True}

    start_res = client.get("/api/v1/auth/google/start")
    assert start_res.status_code == 200
    auth_url = start_res.json()["authorization_url"]
    parsed = urlparse(auth_url)
    assert parsed.netloc == "accounts.google.com"
    state = parse_qs(parsed.query)["state"][0]

    # Invalid state is rejected
    bad_state_res = client.post(
        "/api/v1/auth/google/callback",
        json={"code": "fake-code-123", "state": "invalid-state-token"},
    )
    assert bad_state_res.status_code == 400

    # Valid state + verified Google profile provisions a new user & workspace
    monkeypatch.setattr(
        auth_module,
        "_fetch_google_profile",
        lambda code: {
            "email": "google.founder@example.com",
            "email_verified": True,
            "name": "Google Founder",
        },
    )
    cb1 = client.post(
        "/api/v1/auth/google/callback",
        json={"code": "valid-code-123", "state": state},
    )
    assert cb1.status_code == 200, cb1.text
    body1 = cb1.json()
    assert body1["user"]["email"] == "google.founder@example.com"
    assert body1["default_workspace_id"] is not None

    # Subsequent sign-in logs into the same user & workspace
    cb2 = client.post(
        "/api/v1/auth/google/callback",
        json={"code": "valid-code-456", "state": state},
    )
    assert cb2.status_code == 200, cb2.text
    body2 = cb2.json()
    assert body2["user"]["id"] == body1["user"]["id"]
    assert body2["default_workspace_id"] == body1["default_workspace_id"]
