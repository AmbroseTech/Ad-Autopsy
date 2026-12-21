"""Pydantic v2 request and response schemas for AdAutopsy REST API."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# --- Auth ---
class RegisterRequest(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=2, max_length=120)
    password: str = Field(min_length=8, max_length=128)
    workspace_name: Optional[str] = Field(default=None, max_length=120)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class RefreshRequest(BaseModel):
    refresh_token: str


class GoogleOAuthConfigResponse(BaseModel):
    enabled: bool


class GoogleOAuthStartResponse(BaseModel):
    authorization_url: str


class GoogleOAuthCallbackRequest(BaseModel):
    code: str = Field(min_length=4, max_length=2048)
    state: str = Field(min_length=8, max_length=2048)


class UserOut(ORMModel):
    id: str
    email: str
    full_name: str
    timezone: str
    preferred_currency: str
    created_at: datetime


class AuthResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: UserOut
    default_workspace_id: Optional[str] = None


# --- Workspaces & Brands ---
class WorkspaceCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    workspace_type: str = Field(default="brand", pattern="^(brand|agency)$")
    currency: str = Field(default="USD", max_length=8)
    agency_brand_name: Optional[str] = None


class WorkspaceUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    currency: Optional[str] = None
    agency_brand_name: Optional[str] = None
    agency_primary_color: Optional[str] = None


class WorkspaceOut(ORMModel):
    id: str
    name: str
    slug: str
    workspace_type: str
    currency: str
    agency_brand_name: Optional[str] = None
    agency_primary_color: Optional[str] = None
    is_sample: bool
    created_at: datetime


class InvitationCreate(BaseModel):
    email: EmailStr
    role: str = Field(default="editor", pattern="^(admin|editor|viewer)$")


class BrandCreate(BaseModel):
    workspace_id: str
    name: str = Field(min_length=1, max_length=120)
    industry: str = "General"
    website_url: Optional[str] = None
    target_audience: Optional[str] = None
    brand_voice: Optional[str] = None
    primary_color: Optional[str] = None
    value_proposition: Optional[str] = None


class BrandOut(ORMModel):
    id: str
    workspace_id: str
    name: str
    industry: str
    website_url: Optional[str] = None
    target_audience: Optional[str] = None
    brand_voice: Optional[str] = None
    primary_color: Optional[str] = None
    value_proposition: Optional[str] = None
    created_at: datetime


# --- Creatives ---
class CreativeOut(ORMModel):
    id: str
    workspace_id: str
    brand_id: Optional[str] = None
    title: str
    creative_type: str
    platform: str
    objective: str
    target_audience: Optional[str] = None
    headline: Optional[str] = None
    primary_text: Optional[str] = None
    cta_text: Optional[str] = None
    landing_page_url: Optional[str] = None
    file_url: Optional[str] = None
    thumbnail_url: Optional[str] = None
    mime_type: Optional[str] = None
    file_size_bytes: Optional[int] = None
    media_metadata: dict[str, Any]
    tags: list[str]
    is_sample: bool
    version_number: int
    created_at: datetime


# --- Analyses ---
class AnalysisCreate(BaseModel):
    workspace_id: str
    creative_id: str


class AnalysisScoreOut(ORMModel):
    id: str
    dimension: str
    label: str
    score: float
    confidence: float
    rationale: str


class FindingOut(ORMModel):
    id: str
    title: str
    dimension: str
    severity: str
    category: str
    confidence: float
    observation: str
    location: str
    why_it_matters: str
    recommendation: str
    metric_to_measure: str
    timestamp_seconds: Optional[float] = None


class AnalysisOut(ORMModel):
    id: str
    workspace_id: str
    creative_id: str
    status: str
    engine_version: str
    ai_enriched: bool
    overall_score: Optional[float] = None
    grade: Optional[str] = None
    confidence: Optional[float] = None
    summary: Optional[str] = None
    data_notice: str
    timeline_events: list[dict[str, Any]]
    error_message: Optional[str] = None
    created_at: datetime
    completed_at: Optional[datetime] = None
    scores: list[AnalysisScoreOut] = []
    findings: list[FindingOut] = []


# --- Studio & Hooks ---
class VariationGenerateRequest(BaseModel):
    angles: Optional[list[str]] = None


class VariationOut(ORMModel):
    id: str
    creative_id: str
    angle: str
    hook: str
    headline: str
    primary_text: str
    cta_text: str
    difference_explanation: str
    hypothesis: str
    is_saved: bool
    created_at: datetime


class HookGenerateRequest(BaseModel):
    workspace_id: str
    product_name: str = Field(min_length=2, max_length=120)
    audience: str = Field(default="startup founders", max_length=180)
    platform: str = "meta"
    count: int = Field(default=5, ge=1, le=5)


class HookOut(ORMModel):
    id: str
    workspace_id: str
    product_name: str
    platform: str
    angle: str
    hook_text: str
    opening_visual_direction: str
    estimated_attention_rationale: str
    is_saved: bool
    created_at: datetime


class AssistantChatRequest(BaseModel):
    workspace_id: str
    question: str = Field(min_length=2, max_length=1000)


class ComparisonRequest(BaseModel):
    workspace_id: str
    analysis_a_id: str
    analysis_b_id: str


# --- Competitors ---
class CompetitorCreate(BaseModel):
    workspace_id: str
    name: str = Field(min_length=1, max_length=120)
    website_url: Optional[str] = None
    positioning_notes: Optional[str] = None


class CompetitorCreativeCreate(BaseModel):
    platform: str = "meta"
    headline: str
    hook_pattern: str
    cta_text: Optional[str] = None
    notes: Optional[str] = None


# --- Experiments ---
class ExperimentCreate(BaseModel):
    workspace_id: str
    name: str = Field(min_length=2, max_length=160)
    hypothesis: str = Field(min_length=5, max_length=1000)
    primary_metric: str = "ctr"


class ExperimentVariantCreate(BaseModel):
    name: str
    creative_id: Optional[str] = None
    headline: Optional[str] = None
    impressions: int = Field(default=0, ge=0)
    clicks: int = Field(default=0, ge=0)
    conversions: int = Field(default=0, ge=0)
    spend: float = Field(default=0.0, ge=0.0)


class ExperimentVariantOut(ORMModel):
    id: str
    experiment_id: str
    creative_id: Optional[str] = None
    name: str
    headline: Optional[str] = None
    impressions: int
    clicks: int
    conversions: int
    spend: float


class ExperimentOut(ORMModel):
    id: str
    workspace_id: str
    name: str
    hypothesis: str
    primary_metric: str
    status: str
    winner_variant_id: Optional[str] = None
    statistical_note: Optional[str] = None
    created_at: datetime
    variants: list[ExperimentVariantOut] = []


# --- Reports ---
class ReportCreate(BaseModel):
    workspace_id: str
    analysis_id: str
    title: Optional[str] = None
    report_type: str = "individual_autopsy"
    agency_white_label: bool = False
    client_name: Optional[str] = None


class ReportShareOut(ORMModel):
    id: str
    report_id: str
    share_token: str
    is_revoked: bool
    created_at: datetime


class ReportOut(ORMModel):
    id: str
    workspace_id: str
    analysis_id: Optional[str] = None
    title: str
    report_type: str
    agency_white_label: bool
    client_name: Optional[str] = None
    created_at: datetime
    shares: list[ReportShareOut] = []


# --- Billing (provider-agnostic public schemas; never expose provider brand) ---
class CheckoutRequest(BaseModel):
    workspace_id: str
    plan_code: str = Field(pattern="^(free|pro|agency|business)$")
    currency: str = Field(default="USD", max_length=8)


class DevConfirmCheckoutRequest(BaseModel):
    workspace_id: str
    merchant_reference: str


class SubscriptionOut(BaseModel):
    workspace_id: str
    plan_code: str
    plan_name: str
    status: str
    monthly_analysis_limit: int
    analyses_used_this_period: int
    current_period_start: datetime
    current_period_end: Optional[datetime] = None


class CheckoutPublicResponse(BaseModel):
    merchant_reference: str
    checkout_url: Optional[str] = None
    status: str
    mode: str  # live | development
    message: str
