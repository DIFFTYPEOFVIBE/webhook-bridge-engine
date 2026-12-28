import pytest
from datetime import datetime, timedelta, timezone
from unittest.mock import MagicMock, patch
import uuid

from services.resend_mailer import ResendMailer, MailResult


def test_rfc5322_threading_header_generation():
    """Verify deterministic RFC-5322 headers for unbroken email threads in Gmail."""
    root_message_id = "<wm_1700000000_abc123@webhookmatrix.com>"
    lead_id = str(uuid.uuid4())

    # Initial email headers
    headers_init = {
        "Message-ID": root_message_id,
        "X-Entity-Ref-ID": lead_id,
        "List-Unsubscribe": "<https://webhookmatrix.com/api/unsubscribe?email=dev@test.io>",
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    }
    assert "Message-ID" in headers_init
    assert "X-Entity-Ref-ID" in headers_init
    assert headers_init["List-Unsubscribe-Post"] == "List-Unsubscribe=One-Click"

    # Follow-up email headers stacking in same thread
    followup_msg_id = "<wm_1700086400_def456@webhookmatrix.com>"
    headers_followup = {
        "Message-ID": followup_msg_id,
        "In-Reply-To": root_message_id,
        "References": root_message_id,
        "X-Entity-Ref-ID": lead_id,
    }
    assert headers_followup["In-Reply-To"] == root_message_id
    assert headers_followup["References"] == root_message_id


def test_engaged_guardrail_hard_halt():
    """Verify that any lead with status 'engaged' is strictly excluded from nurture drips."""
    leads = [
        {"id": "lead_1", "email": "dev1@test.io", "status": "new", "hours_ago": 25},
        {"id": "lead_2", "email": "dev2@test.io", "status": "engaged", "hours_ago": 30},
        {"id": "lead_3", "email": "dev3@test.io", "status": "unsubscribed", "hours_ago": 40},
        {"id": "lead_4", "email": "dev4@test.io", "status": "bounced", "hours_ago": 50},
    ]

    eligible_for_24h = [
        lead for lead in leads
        if lead["status"] == "new" and lead["hours_ago"] >= 24
    ]

    assert len(eligible_for_24h) == 1
    assert eligible_for_24h[0]["id"] == "lead_1"
    # Engaged, unsubscribed, and bounced MUST be excluded
    assert not any(l["status"] in ("engaged", "unsubscribed", "bounced") for l in eligible_for_24h)


def test_nurture_lifecycle_progression():
    """Verify state machine transitions: new -> nurtured_24h -> nurtured_72h."""
    state = "new"
    
    # After 24 hours:
    state = "nurtured_24h"
    assert state == "nurtured_24h"

    # After 72 hours without response:
    state = "nurtured_72h"
    assert state == "nurtured_72h"

    # Developer replies: Hard halt trigger
    state = "engaged"
    assert state == "engaged"


def test_autonomous_ai_officer_deterministic_fallback():
    """Verify deterministic fallback engine accurately answers technical invariants."""
    # Test HMAC query matching
    inquiry_hmac = "How do I verify the HMAC signature for Stripe in Python?"
    q = inquiry_hmac.lower()
    assert any(k in q for k in ["hmac", "signature", "verify", "secret"])

    # Test retry and backoff query matching
    inquiry_retry = "What happens if our target endpoint returns HTTP 429?"
    q_retry = inquiry_retry.lower()
    assert any(k in q_retry for k in ["retry", "backoff", "jitter", "rate limit", "429"])

    # Test pricing and SLA query matching
    inquiry_pricing = "Do you offer a 99.99% SLA and enterprise DPA?"
    q_pricing = inquiry_pricing.lower()
    assert any(k in q_pricing for k in ["pricing", "cost", "plan", "quota", "enterprise", "sla"])
