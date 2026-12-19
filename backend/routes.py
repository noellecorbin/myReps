import datetime as dt
import logging
import zipfile
from urllib.parse import quote

import httpx
from fastapi import APIRouter, HTTPException, Query

from services.demographics import (
    DFA_GROUPS,
    get_wealth_shares,
    location_summary,
    lookup_geography,
    official_demographics,
)
from services.elections import get_upcoming_elections
from services.executives import PRESIDENTS, list_executive_officials
from services.legislators import (
    build_term_history,
    gather_bw,
    get_legislators,
    official_from_legislator,
    sanitize_url,
    term_is_current,
)

logger = logging.getLogger(__name__)

router = APIRouter()

@router.get("/api/officials")
async def get_officials(zip: str = Query(..., min_length=5, max_length=10)):
    zip_code = zip.strip()
    if not zip_code.isdigit():
        raise HTTPException(status_code=400, detail="ZIP code must contain only digits")

    async with httpx.AsyncClient() as client:
        geo = await lookup_geography(client, zip_code)
        legislators = await get_legislators(client)

    state = geo["stateAbbr"]
    try:
        district_num = int(geo["congressionalDistrict"])
    except (TypeError, ValueError):
        district_num = None

    officials = []
    for leg in legislators:
        for term in leg.get("terms") or []:
            if not term_is_current(term) or term.get("state") != state:
                continue
            ttype = term.get("type")
            if ttype == "sen" or (ttype in ("rep", "del", "repNonvoting") and (
                term.get("district") == district_num
                or (district_num == 98 and term.get("district") == 0))
            ):
                officials.append(official_from_legislator(leg, term))

    if not officials:
        raise HTTPException(status_code=404, detail="No officials found for that ZIP code")

    return {
        "zip": zip_code,
        "location": location_summary(geo),
        "officials": officials,
    }


@router.get("/api/official/{bioguide}")
async def get_official(bioguide: str):
    bioguide = bioguide.strip().upper()
    async with httpx.AsyncClient() as client:
        legislators = await get_legislators(client)
        leg = next(
            (
                l
                for l in legislators
                if (l.get("id") or {}).get("bioguide") == bioguide
            ),
            None,
        )
        if leg is None:
            raise HTTPException(status_code=404, detail="Official not found")

        member_resp, stats_resp, votes_resp = await gather_bw(client, bioguide)

    terms = leg.get("terms") or []
    current_terms = [t for t in terms if term_is_current(t)]
    current = max(current_terms, key=lambda t: t.get("start", ""), default=None)

    history = build_term_history(leg)
    total_years = round(sum(h["years"] for h in history), 1)

    stats = None
    if stats_resp:
        entries = (stats_resp.get("data") or {}).get("stats") or []
        if entries:
            s = max(entries, key=lambda e: e.get("congress", 0))
            stats = {
                "congress": s.get("congress"),
                "totalVotes": s.get("total_votes"),
                "yea": s.get("yea_count"),
                "nay": s.get("nay_count"),
                "present": s.get("present_count"),
                "notVoting": s.get("not_voting_count"),
                "partyLoyaltyPct": s.get("party_loyalty_pct"),
            }

    votes = []
    if votes_resp:
        for v in votes_resp.get("data") or []:
            bill = v.get("bill") or {}
            if not bill:
                continue
            votes.append(
                {
                    "date": v.get("voted_at"),
                    "position": v.get("position"),
                    "billId": bill.get("id"),
                    "billTitle": bill.get("title"),
                    "billUrl": sanitize_url(bill.get("source_url")),
                    "policyArea": bill.get("policy_area"),
                    "rollCallUrl": sanitize_url(v.get("source_url")),
                }
            )

    name = leg.get("name") or {}
    ids = leg.get("id") or {}
    member = (member_resp or {}).get("data") or {}

    photo_url = sanitize_url(member.get("photo_url")) or (
        f"https://unitedstates.github.io/images/congress/225x275/{bioguide}.jpg"
    )

    return {
        "bioguide": bioguide,
        "name": official_from_legislator(leg, current)["name"] if current else (
            name.get("official_full")
            or f"{name.get('first', '')} {name.get('last', '')}".strip()
        ),
        "role": "Senator" if current and current.get("type") == "sen" else "Representative",
        "party": (current or {}).get("party"),
        "state": (current or {}).get("state"),
        "district": (current or {}).get("district"),
        "photoUrl": photo_url,
        "officialWebsite": sanitize_url((current or {}).get("url")),
        "contactUrl": sanitize_url((current or {}).get("contact_form")),
        **official_demographics(leg),
        "totalYears": total_years,
        "terms": history,
        "votingStats": stats,
        "recentVotes": votes,
        "sources": {
            "congress": sanitize_url(member.get("source_url"))
            or f"https://www.congress.gov/member/{bioguide}",
            "wikipedia": (
                f"https://en.wikipedia.org/wiki/{quote(ids['wikipedia'])}"
                if ids.get("wikipedia")
                else None
            ),
        },
    }


@router.get("/api/wealth-division")
async def get_wealth_division(
    start: str = Query(..., description="Service start date, YYYY-MM-DD"),
    end: str = Query(..., description="Service end date, YYYY-MM-DD"),
):
    try:
        s = dt.date.fromisoformat(start)
        e = dt.date.fromisoformat(end)
    except ValueError:
        raise HTTPException(status_code=400, detail="Dates must be in YYYY-MM-DD format")
    if e < s:
        raise HTTPException(status_code=400, detail="End date must not precede start date")

    try:
        async with httpx.AsyncClient() as client:
            series = await get_wealth_shares(client)
    except (httpx.HTTPError, zipfile.BadZipFile, KeyError) as exc:
        logger.warning("Failed to load wealth division data: %s", exc)
        raise HTTPException(status_code=502, detail="Wealth data source unavailable")

    points = [
        q
        for q in series
        if q["end"] >= s.isoformat() and q["start"] <= e.isoformat()
    ]
    if not points:
        return {"points": [], "summary": [], "source": None}

    first, last = points[0], points[-1]
    summary = []
    for group in DFA_GROUPS:
        a = first["shares"].get(group)
        b = last["shares"].get(group)
        if a is None or b is None:
            continue
        summary.append(
            {
                "group": group,
                "start": a,
                "end": b,
                "change": round(b - a, 1),
            }
        )

    return {
        "start": first["start"],
        "end": last["end"],
        "points": points,
        "summary": summary,
        "presidents": PRESIDENTS,
        "source": "https://www.federalreserve.gov/releases/z1/dataviz/dfa/",
    }


@router.get("/api/elections")
async def get_elections(zip: str = Query(..., min_length=5, max_length=10)):
    zip_code = zip.strip()
    if not zip_code.isdigit():
        raise HTTPException(status_code=400, detail="ZIP code must contain only digits")
    return await get_upcoming_elections(zip_code)


@router.get("/api/executive")
async def get_executive():
    return {"officials": list_executive_officials()}
