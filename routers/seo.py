import html
import os
from typing import Any
from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

router = APIRouter(tags=["seo"])


async def get_db_session() -> AsyncSession:
    raise NotImplementedError("Override get_db_session with your async session dependency.")


def _get_base_url() -> str:
    raw = (
        os.getenv("NEXT_PUBLIC_SITE_URL")
        or os.getenv("SITE_URL")
        or os.getenv("RENDER_EXTERNAL_URL")
        or "https://webhookmatrix.com"
    ).strip()
    if not raw.startswith(("http://", "https://")):
        raw = f"https://{raw}"
    return raw.rstrip("/")


@router.get("/robots.txt", response_class=Response)
async def robots_txt() -> Response:
    base_url = _get_base_url()
    content = f"""User-agent: *
Allow: /
Allow: /integrations
Disallow: /dashboard/
Disallow: /api/

Sitemap: {base_url}/sitemap.xml
Host: {base_url}
"""
    return Response(content=content, media_type="text/plain; charset=utf-8")


@router.get("/{filename}.txt", response_class=Response)
async def indexnow_key_file(filename: str) -> Response:
    configured_key = (
        os.getenv("INDEXNOW_KEY")
        or "3c3fa5a2c6d4c247eb8374d881af79c5"
    ).strip()
    if filename == configured_key:
        return Response(content=f"{configured_key}\n", media_type="text/plain; charset=utf-8")
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not Found")



@router.get("/sitemap.xml", response_class=Response)
async def sitemap_xml(db: AsyncSession = Depends(get_db_session)) -> Response:
    base_url = _get_base_url()
    try:
        rows = (
            await db.execute(
                text(
                    """
                    SELECT source_slug, target_slug, updated_at
                    FROM integration_recipes
                    WHERE is_published = TRUE
                    ORDER BY source_slug ASC, target_slug ASC
                    """
                )
            )
        ).all()
    except Exception:
        rows = []

    urls = [
        f"  <url>\n    <loc>{base_url}</loc>\n    <changefreq>daily</changefreq>\n    <priority>1.0</priority>\n  </url>",
        f"  <url>\n    <loc>{base_url}/integrations</loc>\n    <changefreq>daily</changefreq>\n    <priority>0.9</priority>\n  </url>",
    ]

    for row in rows:
        pair_url = f"{base_url}/integrations/{row.source_slug}-to-{row.target_slug}"
        urls.append(
            f"  <url>\n    <loc>{pair_url}</loc>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>"
        )

    xml_content = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "\n".join(urls)
        + "\n</urlset>"
    )
    return Response(content=xml_content, media_type="application/xml; charset=utf-8")


@router.get("/integrations/{slug}", response_class=Response)
async def integration_recipe_page(
    slug: str,
    db: AsyncSession = Depends(get_db_session),
) -> Response:
    if "-to-" not in slug:
        raise HTTPException(status_code=404, detail="Invalid integration pair slug.")

    source_slug, target_slug = slug.strip().lower().split("-to-", 1)
    row = (
        await db.execute(
            text(
                """
                SELECT source_name, target_name, category, summary, field_mappings, sample_payload
                FROM integration_recipes
                WHERE source_slug = :source_slug
                  AND target_slug = :target_slug
                  AND is_published = TRUE
                LIMIT 1
                """
            ),
            {"source_slug": source_slug, "target_slug": target_slug},
        )
    ).first()

    if not row:
        raise HTTPException(status_code=404, detail="Integration recipe not found.")

    title = f"{row.source_name} to {row.target_name} Webhook Integration & Mapping"
    safe_summary = html.escape(row.summary)
    html_content = f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>{html.escape(title)}</title>
  <meta name="description" content="{safe_summary}">
</head>
<body style="font-family: system-ui, sans-serif; max-width: 800px; margin: 40px auto; padding: 0 20px;">
  <header>
    <a href="/integrations" style="color: #666; text-decoration: none;">← All Integration Recipes</a>
    <h1 style="margin-top: 10px;">{html.escape(row.source_name)} → {html.escape(row.target_name)}</h1>
    <p style="color: #444; font-size: 1.1rem;">{safe_summary}</p>
  </header>
  <main style="margin-top: 30px;">
    <h2>Field Transformation Schema</h2>
    <pre style="background: #f4f4f4; padding: 15px; border-radius: 6px; overflow-x: auto;"><code>{html.escape(str(row.field_mappings))}</code></pre>
    <h2>Sample Inbound Payload</h2>
    <pre style="background: #f4f4f4; padding: 15px; border-radius: 6px; overflow-x: auto;"><code>{html.escape(str(row.sample_payload))}</code></pre>
  </main>
</body>
</html>"""
    return Response(content=html_content, media_type="text/html; charset=utf-8")
