import pytest
from unittest.mock import AsyncMock, MagicMock, patch
import httpx

from scripts.submit_sitemap_indexnow import (
    extract_urls_from_sitemap_xml,
    extract_host,
    submit_sitemap_batches,
    main,
)

SAMPLE_SITEMAP = """<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://webhookmatrix.com/</loc></url>
  <url><loc>https://webhookmatrix.com/integrations</loc></url>
  <url><loc>https://webhookmatrix.com/pricing</loc></url>
</urlset>
"""


def test_extract_urls_from_sitemap_xml():
    urls = extract_urls_from_sitemap_xml(SAMPLE_SITEMAP)
    assert urls == [
        "https://webhookmatrix.com/",
        "https://webhookmatrix.com/integrations",
        "https://webhookmatrix.com/pricing",
    ]


def test_extract_urls_from_invalid_xml_fallback():
    broken_xml = "<urlset><url><loc>https://webhookmatrix.com/a</loc><loc>https://webhookmatrix.com/b</loc>"
    urls = extract_urls_from_sitemap_xml(broken_xml)
    assert urls == [
        "https://webhookmatrix.com/a",
        "https://webhookmatrix.com/b",
    ]


def test_extract_host():
    assert extract_host("https://webhookmatrix.com/pricing") == "webhookmatrix.com"
    assert extract_host("http://api.example.org/path") == "api.example.org"


@pytest.mark.asyncio
async def test_submit_sitemap_batches_dry_run():
    with patch("scripts.submit_sitemap_indexnow.fetch_sitemap_urls", new=AsyncMock(return_value=[
        "https://webhookmatrix.com/a",
        "https://webhookmatrix.com/b",
    ])):
        summary = await submit_sitemap_batches(
            sitemap_url="https://webhookmatrix.com/sitemap.xml",
            api_key="test-key",
            batch_size=1,
            dry_run=True,
        )
        assert summary["total_urls"] == 2
        assert summary["batches_total"] == 2
        assert summary["batches_succeeded"] == 2
        assert summary["batches_failed"] == 0
        assert summary["urls_submitted"] == 2


@pytest.mark.asyncio
async def test_submit_sitemap_batches_live_mock():
    mock_post_resp = MagicMock()
    mock_post_resp.status_code = 200

    mock_client = AsyncMock()
    mock_client.post = AsyncMock(return_value=mock_post_resp)

    with patch("scripts.submit_sitemap_indexnow.fetch_sitemap_urls", new=AsyncMock(return_value=[
        "https://webhookmatrix.com/a",
        "https://webhookmatrix.com/b",
    ])), patch("httpx.AsyncClient", return_value=mock_client):
        mock_client.__aenter__.return_value = mock_client
        mock_client.__aexit__.return_value = None

        summary = await submit_sitemap_batches(
            sitemap_url="https://webhookmatrix.com/sitemap.xml",
            api_key="test-key",
            batch_size=500,
            dry_run=False,
        )
        assert summary["batches_succeeded"] == 1
        assert summary["urls_submitted"] == 2
