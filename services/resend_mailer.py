"""
WebhookMatrix Resend Mailer Service
===================================
High-reliability transactional & developer lifecycle email dispatch using Resend API.
Provides HTML + Plain Text templates for:
  - Daily Autonomous Operational Briefing (Founder digest to onzieb@gmail.com)
  - Pre-Dunning & Card Expiry Warnings (Churn defense)
  - Dead-Letter / Retry Exhaustion Alerts (Developer reliability notification)
  - Quota Threshold Warnings (80% / 100% capacity upgrade hook)

Barnes Enterprises LLC (c) 2026.
"""

from dataclasses import dataclass
import logging
import os
from typing import Any, Dict, List, Optional
import httpx

logger = logging.getLogger("webhookmatrix.mailer")

RESEND_API_URL = "https://api.resend.com/emails"
DEFAULT_FROM_EMAIL = os.getenv("RESEND_FROM_EMAIL", "WebhookMatrix <system@webhookmatrix.com>")
DEFAULT_FOUNDER_EMAIL = os.getenv("FOUNDER_EMAIL", "onzieb@gmail.com")
DEFAULT_REPLY_TO = os.getenv("RESEND_REPLY_TO", "onzieb@gmail.com")


@dataclass
class MailResult:
    success: bool
    email_id: Optional[str] = None
    error: Optional[str] = None
    dry_run: bool = False


class ResendMailer:
    def __init__(
        self,
        api_key: Optional[str] = None,
        from_email: Optional[str] = None,
        reply_to: Optional[str] = None,
        timeout_seconds: float = 10.0,
    ) -> None:
        self.api_key = os.getenv("RESEND_API_KEY") if api_key is None else api_key
        self.from_email = from_email or os.getenv("RESEND_FROM_EMAIL", DEFAULT_FROM_EMAIL)
        self.reply_to = reply_to or os.getenv("RESEND_REPLY_TO", DEFAULT_REPLY_TO)
        self.timeout_seconds = timeout_seconds

    @property
    def is_configured(self) -> bool:
        return bool(self.api_key and self.api_key.strip())

    def send_email_sync(
        self,
        to: str | List[str],
        subject: str,
        html: str,
        text: Optional[str] = None,
        from_email: Optional[str] = None,
        reply_to: Optional[str] = None,
    ) -> MailResult:
        """Synchronous email dispatch using httpx (ideal for CLI maintenance scripts)."""
        recipients = [to] if isinstance(to, str) else to
        sender = from_email or self.from_email

        if not self.is_configured:
            logger.info(
                "[ResendMailer DRY-RUN] Sync email to %s: '%s' (RESEND_API_KEY not configured)",
                recipients,
                subject,
            )
            return MailResult(
                success=True,
                email_id="dry_run_no_api_key",
                dry_run=True,
            )

        payload: Dict[str, Any] = {
            "from": sender,
            "to": recipients,
            "subject": subject,
            "html": html,
        }
        if text:
            payload["text"] = text
        target_reply = reply_to or self.reply_to
        if target_reply:
            payload["reply_to"] = target_reply

        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
            "User-Agent": "WebhookMatrix-Mailer/1.0",
        }

        try:
            with httpx.Client(timeout=self.timeout_seconds) as client:
                res = client.post(RESEND_API_URL, json=payload, headers=headers)
                if 200 <= res.status_code < 300:
                    data = res.json()
                    email_id = data.get("id")
                    logger.info("Successfully dispatched email %s to %s via Resend.", email_id, recipients)
                    return MailResult(success=True, email_id=email_id)
                else:
                    err_msg = f"Resend API error HTTP {res.status_code}: {res.text[:300]}"
                    logger.error(err_msg)
                    return MailResult(success=False, error=err_msg)
        except Exception as exc:
            err_msg = f"Resend HTTP request failed: {type(exc).__name__}: {str(exc)}"
            logger.error(err_msg, exc_info=True)
            return MailResult(success=False, error=err_msg)

    async def send_email_async(
        self,
        to: str | List[str],
        subject: str,
        html: str,
        text: Optional[str] = None,
        from_email: Optional[str] = None,
        reply_to: Optional[str] = None,
    ) -> MailResult:
        """Asynchronous email dispatch (ideal for FastAPI routes and async workers)."""
        recipients = [to] if isinstance(to, str) else to
        sender = from_email or self.from_email

        if not self.is_configured:
            logger.info(
                "[ResendMailer DRY-RUN] Async email to %s: '%s' (RESEND_API_KEY not configured)",
                recipients,
                subject,
            )
            return MailResult(
                success=True,
                email_id="dry_run_no_api_key",
                dry_run=True,
            )

        payload: Dict[str, Any] = {
            "from": sender,
            "to": recipients,
            "subject": subject,
            "html": html,
        }
        if text:
            payload["text"] = text
        target_reply = reply_to or self.reply_to
        if target_reply:
            payload["reply_to"] = target_reply

        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
            "User-Agent": "WebhookMatrix-Mailer/1.0",
        }

        try:
            async with httpx.AsyncClient(timeout=self.timeout_seconds) as client:
                res = await client.post(RESEND_API_URL, json=payload, headers=headers)
                if 200 <= res.status_code < 300:
                    data = res.json()
                    email_id = data.get("id")
                    logger.info("Successfully dispatched async email %s to %s via Resend.", email_id, recipients)
                    return MailResult(success=True, email_id=email_id)
                else:
                    err_msg = f"Resend API error HTTP {res.status_code}: {res.text[:300]}"
                    logger.error(err_msg)
                    return MailResult(success=False, error=err_msg)
        except Exception as exc:
            err_msg = f"Resend async HTTP request failed: {type(exc).__name__}: {str(exc)}"
            logger.error(err_msg, exc_info=True)
            return MailResult(success=False, error=err_msg)

    # --------------------------------------------------------------------------
    # Specialized Lifecycle & Transactional Templates
    # --------------------------------------------------------------------------

    def send_operational_briefing(
        self,
        html_report: str,
        date_str: str,
        verdict: str = "NOMINAL",
        to_email: str = DEFAULT_FOUNDER_EMAIL,
    ) -> MailResult:
        """Send daily operational and self-healing executive digest."""
        icon = "🟢" if verdict == "NOMINAL" else "⚠️"
        subject = f"{icon} WebhookMatrix Operational Briefing — {date_str} [{verdict}]"
        text = f"WebhookMatrix Daily Operations Briefing for {date_str}. Verdict: {verdict}. Review in dashboard: https://webhookmatrix.com/dashboard/financials"
        return self.send_email_sync(
            to=to_email,
            subject=subject,
            html=html_report,
            text=text,
        )

    def send_pre_dunning_warning(
        self,
        to_email: str,
        brand: str,
        last4: str,
        exp_month: int,
        exp_year: int,
        update_url: str = "https://webhookmatrix.com/dashboard",
    ) -> MailResult:
        """Send card expiration notice (30-45 days ahead) to prevent involuntary churn."""
        subject = f"Action Required: Your {brand.upper()} ending in {last4} expires soon"
        html = f"""<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px;">
  <div style="max-width: 580px; margin: 0 auto; background-color: #ffffff; border-radius: 10px; border: 1px solid #e2e8f0; padding: 28px;">
    <div style="font-size: 13px; font-weight: bold; color: #4f46e5; text-transform: uppercase; letter-spacing: 0.05em;">WebhookMatrix Revenue Defense</div>
    <h2 style="font-size: 20px; font-weight: 800; color: #0f172a; margin-top: 8px;">Update Your Payment Method</h2>
    <p style="font-size: 14px; color: #334155; line-height: 1.6;">
      We noticed that your registered payment card <strong>{brand.upper()} ****{last4}</strong> is set to expire on <strong>{exp_month:02d}/{exp_year}</strong>.
    </p>
    <p style="font-size: 14px; color: #334155; line-height: 1.6;">
      To prevent any interruption to your live webhook ingestion or delivery retries, please update your billing details.
    </p>
    <div style="margin: 28px 0; text-align: center;">
      <a href="{update_url}" style="background-color: #4f46e5; color: #ffffff; padding: 12px 24px; border-radius: 6px; font-weight: 600; text-decoration: none; font-size: 14px; display: inline-block;">
        Update Billing Details &rarr;
      </a>
    </div>
    <hr style="border: 0; border-top: 1px solid #f1f5f9; margin: 24px 0;" />
    <div style="font-size: 12px; color: #94a3b8; line-height: 1.5;">
      Barnes Enterprises LLC &bull; Guaranteed Webhook Delivery Infrastructure
    </div>
  </div>
</body>
</html>"""
        text = (
            f"Action Required: Your payment card {brand.upper()} ****{last4} expires on {exp_month:02d}/{exp_year}.\n"
            f"Update your billing info at: {update_url}\n"
        )
        return self.send_email_sync(
            to=to_email,
            subject=subject,
            html=html,
            text=text,
        )

    async def send_delivery_exhaustion_alert(
        self,
        to_email: str,
        endpoint_id: str,
        target_url: str,
        idempotency_key: str,
        attempt_count: int,
        last_error: Optional[str] = None,
        dashboard_url: str = "https://webhookmatrix.com/dashboard/webhooks",
    ) -> MailResult:
        """Send immediate notification when a webhook message exhausts all exponential retries."""
        subject = f"🚨 Alert: Webhook Delivery Retries Exhausted ({target_url[:40]}...)"
        err_display = last_error or "Target endpoint failed to acknowledge HTTP 2xx"
        html = f"""<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px;">
  <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 10px; border: 1px solid #fee2e2; padding: 28px;">
    <div style="font-size: 12px; font-weight: bold; color: #dc2626; text-transform: uppercase; letter-spacing: 0.05em;">Dead-Letter Queue Alert</div>
    <h2 style="font-size: 20px; font-weight: 800; color: #991b1b; margin-top: 6px;">Webhook Retries Exhausted</h2>
    <p style="font-size: 14px; color: #334155; line-height: 1.6;">
      An inbound webhook event failed to deliver after <strong>{attempt_count} retry attempts</strong> with exponential backoff and jitter. It has been moved to dead-letter state.
    </p>

    <div style="background-color: #fef2f2; border: 1px solid #fecaca; border-radius: 6px; padding: 14px; font-family: monospace; font-size: 12px; color: #991b1b; margin: 16px 0;">
      <div><strong>Target URL:</strong> {target_url}</div>
      <div style="margin-top: 4px;"><strong>Endpoint ID:</strong> {endpoint_id}</div>
      <div style="margin-top: 4px;"><strong>Idempotency Key:</strong> {idempotency_key}</div>
      <div style="margin-top: 4px;"><strong>Last Error:</strong> {err_display}</div>
    </div>

    <div style="margin: 24px 0; text-align: center;">
      <a href="{dashboard_url}" style="background-color: #dc2626; color: #ffffff; padding: 12px 24px; border-radius: 6px; font-weight: 600; text-decoration: none; font-size: 14px; display: inline-block;">
        Inspect Dead-Letter Queue &rarr;
      </a>
    </div>

    <hr style="border: 0; border-top: 1px solid #f1f5f9; margin: 24px 0;" />
    <div style="font-size: 11px; color: #94a3b8;">
      WebhookMatrix Guaranteed Delivery Sentinel &bull; Barnes Enterprises LLC
    </div>
  </div>
</body>
</html>"""
        text = (
            f"Alert: Webhook delivery retries exhausted for {target_url}.\n"
            f"Endpoint: {endpoint_id}\n"
            f"Idempotency: {idempotency_key}\n"
            f"Attempts: {attempt_count}\n"
            f"Error: {err_display}\n"
            f"Inspect at: {dashboard_url}"
        )
        return await self.send_email_async(
            to=to_email,
            subject=subject,
            html=html,
            text=text,
        )

    async def send_quota_threshold_warning(
        self,
        to_email: str,
        plan_tier: str,
        current_deliveries: int,
        delivery_limit: int,
        threshold_pct: int,
        upgrade_url: str = "https://webhookmatrix.com/pricing",
    ) -> MailResult:
        """Send quota usage warning (80% or 100%) with 1-click tier upgrade CTA."""
        is_capped = threshold_pct >= 100
        icon = "⛔" if is_capped else "⚠️"
        subject = f"{icon} WebhookMatrix Quota Warning: {threshold_pct}% of {plan_tier.capitalize()} plan used"

        html = f"""<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px;">
  <div style="max-width: 580px; margin: 0 auto; background-color: #ffffff; border-radius: 10px; border: 1px solid #e2e8f0; padding: 28px;">
    <div style="font-size: 12px; font-weight: bold; color: {'#dc2626' if is_capped else '#d97706'}; text-transform: uppercase; letter-spacing: 0.05em;">Usage Alert</div>
    <h2 style="font-size: 20px; font-weight: 800; color: #0f172a; margin-top: 6px;">
      {'Delivery Quota Reached' if is_capped else 'Approaching Monthly Delivery Quota'}
    </h2>
    <p style="font-size: 14px; color: #334155; line-height: 1.6;">
      Your workspace has processed <strong>{current_deliveries:,} / {delivery_limit:,}</strong> monthly deliveries ({threshold_pct}% of your <strong>{plan_tier.capitalize()}</strong> quota).
    </p>

    <div style="margin: 28px 0; text-align: center;">
      <a href="{upgrade_url}" style="background-color: #4f46e5; color: #ffffff; padding: 12px 24px; border-radius: 6px; font-weight: 600; text-decoration: none; font-size: 14px; display: inline-block;">
        Upgrade Workspace Quota &rarr;
      </a>
    </div>

    <hr style="border: 0; border-top: 1px solid #f1f5f9; margin: 24px 0;" />
    <div style="font-size: 11px; color: #94a3b8;">
      WebhookMatrix Capacity Sentinel &bull; Barnes Enterprises LLC
    </div>
  </div>
</body>
</html>"""
        text = (
            f"WebhookMatrix Quota Alert: {threshold_pct}% used ({current_deliveries:,}/{delivery_limit:,} on {plan_tier} plan).\n"
            f"Upgrade at: {upgrade_url}"
        )
        return await self.send_email_async(
            to=to_email,
            subject=subject,
            html=html,
            text=text,
        )


default_mailer = ResendMailer()

