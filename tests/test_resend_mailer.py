import asyncio
import json
from unittest.mock import MagicMock, patch
import uuid
import httpx
import pytest
from services.resend_mailer import MailResult, ResendMailer
from services.workspace_quotas import WorkspaceQuotaSnapshot, notify_quota_threshold_if_needed


def test_mailer_dry_run_when_no_api_key():
    mailer = ResendMailer(api_key="")
    assert not mailer.is_configured

    res_sync = mailer.send_email_sync(
        to="dev@example.com",
        subject="Test Sync",
        html="<p>Test</p>",
    )
    assert res_sync.success is True
    assert res_sync.dry_run is True
    assert res_sync.email_id == "dry_run_no_api_key"


@pytest.mark.asyncio
async def test_mailer_async_dry_run_when_no_api_key():
    mailer = ResendMailer(api_key="")
    assert not mailer.is_configured

    res_async = await mailer.send_email_async(
        to="dev@example.com",
        subject="Test Async",
        html="<p>Test</p>",
    )
    assert res_async.success is True
    assert res_async.dry_run is True


def test_mailer_sync_success_with_resend_api():
    mailer = ResendMailer(api_key="re_test_key_12345")
    assert mailer.is_configured

    mock_resp = httpx.Response(
        status_code=200,
        content=json.dumps({"id": "re_email_abc123"}).encode("utf-8"),
        request=httpx.Request("POST", "https://api.resend.com/emails"),
    )

    with patch.object(httpx.Client, "post", return_value=mock_resp) as mock_post:
        res = mailer.send_email_sync(
            to="founder@example.com",
            subject="Operational Health Report",
            html="<h1>Nominal</h1>",
        )
        assert res.success is True
        assert res.email_id == "re_email_abc123"
        assert res.dry_run is False

        mock_post.assert_called_once()
        _, kwargs = mock_post.call_args
        assert kwargs["json"]["to"] == ["founder@example.com"]
        assert kwargs["json"]["subject"] == "Operational Health Report"
        assert "Authorization" in kwargs["headers"]
        assert kwargs["headers"]["Authorization"] == "Bearer re_test_key_12345"


@pytest.mark.asyncio
async def test_mailer_async_api_error_handling():
    mailer = ResendMailer(api_key="re_invalid_key")
    assert mailer.is_configured

    mock_resp = httpx.Response(
        status_code=401,
        content=json.dumps({"statusCode": 401, "message": "API key is invalid"}).encode("utf-8"),
        request=httpx.Request("POST", "https://api.resend.com/emails"),
    )

    with patch.object(httpx.AsyncClient, "post", return_value=mock_resp):
        res = await mailer.send_email_async(
            to="founder@example.com",
            subject="Test Error",
            html="<p>Error</p>",
        )
        assert res.success is False
        assert "HTTP 401" in res.error
        assert res.email_id is None


def test_send_operational_briefing_template():
    mailer = ResendMailer(api_key="")
    res = mailer.send_operational_briefing(
        html_report="<div>Operational Metrics: 100% healthy</div>",
        date_str="2026-12-21",
        verdict="NOMINAL",
        to_email="onzieb@gmail.com",
    )
    assert res.success is True
    assert res.dry_run is True


def test_send_pre_dunning_warning_template():
    mailer = ResendMailer(api_key="")
    res = mailer.send_pre_dunning_warning(
        to_email="customer@scaleops.io",
        brand="visa",
        last4="4242",
        exp_month=1,
        exp_year=2027,
    )
    assert res.success is True
    assert res.dry_run is True


@pytest.mark.asyncio
async def test_send_delivery_exhaustion_alert_template():
    mailer = ResendMailer(api_key="")
    res = await mailer.send_delivery_exhaustion_alert(
        to_email="developer@enterprise.io",
        endpoint_id=str(uuid.uuid4()),
        target_url="https://api.enterprise.io/webhooks",
        idempotency_key="idemp_exhausted_001",
        attempt_count=6,
        last_error="HTTP 504 Gateway Timeout",
    )
    assert res.success is True
    assert res.dry_run is True


@pytest.mark.asyncio
async def test_send_quota_threshold_warning_template():
    mailer = ResendMailer(api_key="")
    res_80 = await mailer.send_quota_threshold_warning(
        to_email="lead@startup.com",
        plan_tier="starter",
        current_deliveries=80_000,
        delivery_limit=100_000,
        threshold_pct=80,
    )
    assert res_80.success is True

    res_100 = await mailer.send_quota_threshold_warning(
        to_email="lead@startup.com",
        plan_tier="starter",
        current_deliveries=100_000,
        delivery_limit=100_000,
        threshold_pct=100,
    )
    assert res_100.success is True


@pytest.mark.asyncio
async def test_notify_quota_threshold_under_limit():
    # If usage is < 80%, no email should be dispatched
    mock_db = MagicMock()
    tenant_id = uuid.uuid4()
    snapshot = WorkspaceQuotaSnapshot(
        tenant_id=tenant_id,
        plan_tier="starter",
        subscription_status="active",
        endpoints_used=1,
        monthly_endpoint_limit=10,
        monthly_deliveries_used=50_000,
        monthly_delivery_limit=100_000,
    )

    with patch("services.resend_mailer.default_mailer.send_quota_threshold_warning") as mock_mail:
        await notify_quota_threshold_if_needed(mock_db, tenant_id, snapshot)
        mock_mail.assert_not_called()
