import asyncio
import datetime as dt
import logging
import os

import httpx
from fastapi import HTTPException

logger = logging.getLogger(__name__)

CIVIC_API_BASE = "https://www.googleapis.com/civicinfo/v2"
MAX_ELECTIONS = 4

_elections_cache: list[dict] | None = None


def _api_key() -> str:
    key = os.getenv("GOOGLE_CIVIC_API_KEY")
    if not key:
        raise HTTPException(
            status_code=503,
            detail="Elections data source is not configured",
        )
    return key


async def _list_elections(client: httpx.AsyncClient) -> list[dict]:
    global _elections_cache
    if _elections_cache is not None:
        return _elections_cache
    resp = await client.get(
        f"{CIVIC_API_BASE}/elections",
        params={"key": _api_key()},
        timeout=30,
    )
    resp.raise_for_status()
    _elections_cache = resp.json().get("elections") or []
    return _elections_cache


async def _voterinfo(
    client: httpx.AsyncClient, address: str, election_id: str
) -> dict | None:
    resp = await client.get(
        f"{CIVIC_API_BASE}/voterinfo",
        params={
            "address": address,
            "electionId": election_id,
            "key": _api_key(),
        },
        timeout=30,
    )
    if resp.status_code == 404:
        return None
    resp.raise_for_status()
    return resp.json()


def _normalize_contest(contest: dict) -> dict:
    candidates = []
    seen = set()
    for cand in contest.get("candidates") or []:
        name = (cand.get("name") or "").strip()
        if not name or name in seen:
            continue
        seen.add(name)
        candidates.append(
            {
                "name": name,
                "party": cand.get("party"),
                "url": cand.get("candidateUrl"),
            }
        )

    measures = []
    for ref in contest.get("referendums") or []:
        title = (ref.get("title") or ref.get("subtitle") or "").strip()
        if not title:
            continue
        measures.append(
            {
                "title": title,
                "description": ref.get("propositionText"),
            }
        )

    return {
        "office": contest.get("office") or "Office",
        "level": contest.get("level"),
        "candidates": candidates,
        "measures": measures,
    }


async def get_upcoming_elections(zip_code: str) -> dict:
    today = dt.date.today().isoformat()
    try:
        async with httpx.AsyncClient() as client:
            elections = [
                e
                for e in await _list_elections(client)
                if (e.get("electionDay") or "") >= today
            ][:MAX_ELECTIONS]
            if not elections:
                return {"zip": zip_code, "elections": []}

            infos = await asyncio.gather(
                *(
                    _voterinfo(client, zip_code, e["id"])
                    for e in elections
                    if e.get("id")
                ),
                return_exceptions=True,
            )
    except httpx.HTTPError as exc:
        logger.warning("Failed to load elections data: %s", exc)
        raise HTTPException(status_code=502, detail="Elections data source unavailable")

    result = []
    for election, info in zip(elections, infos):
        if isinstance(info, BaseException):
            logger.warning(
                "Voter info unavailable for election %s: %s",
                election.get("id"),
                info,
            )
            continue
        contests = [
            _normalize_contest(c)
            for c in (info or {}).get("contests") or []
        ]
        result.append(
            {
                "id": election.get("id"),
                "name": election.get("name"),
                "electionDay": election.get("electionDay"),
                "contests": contests,
            }
        )

    return {"zip": zip_code, "elections": result}
