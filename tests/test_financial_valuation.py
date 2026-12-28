"""
Unit tests for WebhookMatrix Real-Time Enterprise Valuation Engine
"""

import pytest
from scripts.generate_financials import (
    compute_implied_valuation,
    compute_financial_statements,
    render_terminal_report,
    render_markdown_report,
    IP_ASSET_BASE_FLOOR,
)


def test_valuation_zero_arr_returns_asset_floor():
    val = compute_implied_valuation(
        arr=0.0,
        gross_margin_pct=0.0,
        active_subscriptions=0,
        enterprise_count=0,
    )
    assert val["conservative_ev"] == 0.0
    assert val["target_ev"] == 0.0
    assert val["premium_ev"] == 0.0
    assert val["effective_enterprise_value"] == IP_ASSET_BASE_FLOOR
    assert val["target_multiple"] == 9.0  # 8.0 base + 1.0 moat


def test_valuation_high_margin_and_enterprise():
    val = compute_implied_valuation(
        arr=100_000.0,
        gross_margin_pct=96.5,
        active_subscriptions=25,
        enterprise_count=3,
    )
    # 8.0 base + 2.0 margin + 1.0 enterprise + 1.0 moat = 12.0x target multiple
    assert val["target_multiple"] == 12.0
    assert val["conservative_multiple"] == 6.0
    assert val["premium_multiple"] == 14.0
    assert val["conservative_ev"] == 600_000.0
    assert val["target_ev"] == 1_200_000.0
    assert val["premium_ev"] == 1_400_000.0
    assert val["effective_enterprise_value"] == 1_200_000.0
    assert len(val["multiple_breakdown"]) == 4


def test_compute_financial_statements_includes_valuation():
    mock_data = {
        "available_cash": 12500.0,
        "pending_cash": 1500.0,
        "mrr": 3941.0,
        "arr": 47292.0,
        "active_subscriptions": 59,
        "sub_counts": {"pro": 52, "enterprise": 7, "free": 120},
        "gross_invoiced_lifetime": 25000.0,
        "stripe_fees_lifetime": 750.0,
        "refunds_lifetime": 0.0,
        "accounts_receivable": 500.0,
        "deferred_revenue": 1200.0,
    }

    report = compute_financial_statements(mock_data)
    assert "valuation" in report
    val = report["valuation"]
    assert val["target_multiple"] >= 10.0
    assert val["target_ev"] > 0
    assert val["effective_enterprise_value"] >= IP_ASSET_BASE_FLOOR

    # Terminal report formatting test
    term_report = render_terminal_report(report)
    assert "INSTITUTIONAL VALUATION ENGINE" in term_report
    assert "EFFECTIVE ENTERPRISE VALUE (EV)" in term_report

    # Markdown report formatting test
    md_report = render_markdown_report(report)
    assert "Real-Time Institutional Enterprise Valuation Engine" in md_report
    assert "EFFECTIVE ENTERPRISE VALUE (EV)" in md_report
