from typing import Any

import pytest

from scripts import smoke_live_deployment as smoke_mod
from scripts.smoke_live_deployment import run_smoke_checks


class _StubResponse:
    def __init__(
        self,
        status_code: int,
        *,
        json_data: dict[str, Any] | None = None,
        text_body: str = "",
        content_type: str = "text/html; charset=utf-8",
    ) -> None:
        self.status_code = status_code
        self._json_data = json_data
        self.text = text_body
        self.headers = {"content-type": content_type}

    def json(self) -> dict[str, Any]:
        if self._json_data is None:
            raise ValueError("No JSON payload configured.")
        return self._json_data


class _StubAsyncClient:
    """Stubs httpx.AsyncClient.get by requested URL for deterministic smoke tests."""

    def __init__(self, routes: dict[str, _StubResponse | Exception]) -> None:
        self._routes = routes
        self.requested_urls: list[str] = []

    async def __aenter__(self) -> "_StubAsyncClient":
        return self

    async def __aexit__(self, exc_type, exc, tb) -> None:
        return None

    async def get(self, url: str) -> _StubResponse:
        self.requested_urls.append(url)
        outcome = self._routes.get(url)
        if isinstance(outcome, Exception):
            raise outcome
        if outcome is None:
            return _StubResponse(404, text_body="Not Found")
        return outcome


@pytest.mark.asyncio
async def test_smoke_checks_pass_when_healthz_sitemap_and_recipe_ok(monkeypatch):
    base_url = "https://hooks.example.com"
    client_holder: list[_StubAsyncClient] = []

    routes = {
        f"{base_url}/healthz": _StubResponse(
            200,
            json_data={"status": "ok", "database": "up"},
            content_type="application/json",
        ),
        f"{base_url}/sitemap.xml": _StubResponse(
            200,
            text_body=(
                '<?xml version="1.0" encoding="UTF-8"?>'
                "<urlset>"
                f"<url><loc>{base_url}/integrations/stripe-to-slack</loc></url>"
                "</urlset>"
            ),
            content_type="application/xml",
        ),
        f"{base_url}/integrations/stripe-to-slack": _StubResponse(
            200,
            text_body="<html><body><h1>Stripe to Slack Webhook</h1></body></html>",
            content_type="text/html",
        ),
    }

    def make_client(*args, **kwargs):
        client = _StubAsyncClient(routes)
        client_holder.append(client)
        return client

    monkeypatch.setattr(smoke_mod.httpx, "AsyncClient", make_client)

    passed, report = await run_smoke_checks(base_url=base_url)

    assert passed is True
    assert report["passed"] is True
    assert report["checks"]["healthz"]["ok"] is True
    assert report["checks"]["sitemap_xml"]["ok"] is True
    assert report["checks"]["integration_page"]["ok"] is True
    assert report["checks"]["integration_page"]["url"] == f"{base_url}/integrations/stripe-to-slack"
    assert client_holder[0].requested_urls == [
        f"{base_url}/healthz",
        f"{base_url}/sitemap.xml",
        f"{base_url}/integrations/stripe-to-slack",
    ]


@pytest.mark.asyncio
async def test_smoke_checks_fail_when_sitemap_has_no_integration_url(monkeypatch):
    base_url = "https://hooks.example.com"
    routes = {
        f"{base_url}/healthz": _StubResponse(
            200,
            json_data={"status": "ok"},
            content_type="application/json",
        ),
        f"{base_url}/sitemap.xml": _StubResponse(
            200,
            text_body=(
                '<?xml version="1.0" encoding="UTF-8"?>'
                "<urlset>"
                f"<url><loc>{base_url}/pricing</loc></url>"
                "</urlset>"
            ),
            content_type="application/xml",
        ),
    }

    monkeypatch.setattr(
        smoke_mod.httpx,
        "AsyncClient",
        lambda *args, **kwargs: _StubAsyncClient(routes),
    )

    passed, report = await run_smoke_checks(base_url=base_url, slug=None)

    assert passed is False
    assert report["checks"]["healthz"]["ok"] is True
    assert report["checks"]["sitemap_xml"]["ok"] is True
    assert report["checks"]["integration_page"]["ok"] is False
    assert "No /integrations/<slug> URL found" in report["checks"]["integration_page"]["error"]


@pytest.mark.asyncio
async def test_smoke_checks_fail_when_healthz_returns_503(monkeypatch):
    base_url = "https://hooks.example.com"
    routes = {
        f"{base_url}/healthz": _StubResponse(
            503,
            json_data={"status": "degraded", "database": "down"},
            content_type="application/json",
        ),
        f"{base_url}/sitemap.xml": _StubResponse(
            200,
            text_body=f"<urlset><url><loc>{base_url}/integrations/hubspot-to-notion</loc></url></urlset>",
            content_type="application/xml",
        ),
        f"{base_url}/integrations/hubspot-to-notion": _StubResponse(
            200,
            text_body="<html><body>OK</body></html>",
            content_type="text/html",
        ),
    }

    monkeypatch.setattr(
        smoke_mod.httpx,
        "AsyncClient",
        lambda *args, **kwargs: _StubAsyncClient(routes),
    )

    passed, report = await run_smoke_checks(base_url=base_url)

    assert passed is False
    assert report["checks"]["healthz"]["ok"] is False
    assert report["checks"]["healthz"]["status_code"] == 503
    assert report["checks"]["sitemap_xml"]["ok"] is True
    assert report["checks"]["integration_page"]["ok"] is True
