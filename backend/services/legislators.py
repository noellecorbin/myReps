import asyncio
import datetime as dt
import logging
from urllib.parse import urlparse

import httpx

logger = logging.getLogger(__name__)

LEGISLATORS_URL = "https://unitedstates.github.io/congress-legislators/legislators-current.json"
BALLOTWATCH = "https://www.ballotwatch.io/api/v1"

_legislators_cache: list[dict] | None = None


def sanitize_url(url: str | None) -> str | None:
    if not url or not isinstance(url, str):
        return None
    try:
        parsed = urlparse(url.strip())
    except ValueError:
        return None
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        return None
    return url.strip()


async def get_legislators(client: httpx.AsyncClient) -> list[dict]:
    global _legislators_cache
    if _legislators_cache is None:
        resp = await client.get(LEGISLATORS_URL, timeout=30)
        resp.raise_for_status()
        _legislators_cache = resp.json()
    return _legislators_cache


def term_is_current(term: dict) -> bool:
    today = dt.date.today().isoformat()
    return term.get("start", "") <= today <= term.get("end", "9999-12-31")


def official_from_legislator(leg: dict, term: dict) -> dict:
    is_sen = term.get("type") == "sen"
    bioguide = (leg.get("id") or {}).get("bioguide")
    name = leg.get("name") or {}
    return {
        "bioguide": bioguide,
        "name": name.get("official_full") or f"{name.get('first', '')} {name.get('last', '')}".strip(),
        "role": "Senator" if is_sen else "Representative",
        "party": term.get("party"),
        "state": term.get("state"),
        "district": term.get("district"),
        "officialWebsite": sanitize_url(term.get("url")),
        "contactUrl": sanitize_url(term.get("contact_form")),
        "photoUrl": (
            f"https://unitedstates.github.io/images/congress/225x275/{bioguide}.jpg"
            if bioguide
            else None
        ),
    }


def years_between(start: str, end: str) -> float:
    try:
        s = dt.date.fromisoformat(start)
        e = dt.date.fromisoformat(end) if end else dt.date.today()
    except ValueError:
        return 0.0
    return round(max((e - s).days / 365.25, 0.0), 1)


def build_term_history(leg: dict) -> list[dict]:
    terms = sorted(leg.get("terms") or [], key=lambda t: t.get("start", ""))
    history = []
    for t in terms:
        is_sen = t.get("type") == "sen"
        history.append(
            {
                "chamber": "Senate" if is_sen else ("House" if t.get("type") == "rep" else t.get("type")),
                "state": t.get("state"),
                "district": t.get("district"),
                "party": t.get("party"),
                "start": t.get("start"),
                "end": t.get("end"),
                "current": term_is_current(t),
                "years": years_between(t.get("start", ""), t.get("end") or dt.date.today().isoformat()),
            }
        )
    return history


async def ballotwatch_get(client: httpx.AsyncClient, path: str) -> dict | None:
    try:
        resp = await client.get(f"{BALLOTWATCH}{path}", timeout=20)
        if resp.status_code == 200:
            return resp.json()
        logger.warning("BallotWatch returned %s for %s", resp.status_code, path)
    except httpx.HTTPError as exc:
        logger.warning("BallotWatch request failed for %s: %s", path, exc)
    return None


async def gather_bw(client: httpx.AsyncClient, bioguide: str):
    return await asyncio.gather(
        ballotwatch_get(client, f"/members/{bioguide}"),
        ballotwatch_get(client, f"/members/{bioguide}/stats"),
        ballotwatch_get(client, f"/members/{bioguide}/votes?limit=50"),
    )
