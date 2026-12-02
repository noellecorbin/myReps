import asyncio
import csv
import datetime as dt
import io
import logging
import zipfile
from urllib.parse import quote

import httpx
from fastapi import APIRouter, HTTPException, Query

logger = logging.getLogger(__name__)

router = APIRouter()

CENSUS_GEOCODER = "https://geocoding.geo.census.gov/geocoder/geographies/coordinates"
ZIPPOPOTAM = "https://api.zippopotam.us/us/{zip}"
LEGISLATORS_URL = "https://unitedstates.github.io/congress-legislators/legislators-current.json"
BALLOTWATCH = "https://www.ballotwatch.io/api/v1"
DFA_ZIP_URL = "https://www.federalreserve.gov/releases/z1/dataviz/download/zips/dfa.zip"

_legislators_cache: list[dict] | None = None
_wealth_cache: list[dict] | None = None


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
        "officialWebsite": term.get("url"),
        "contactUrl": term.get("contact_form"),
        "photoUrl": (
            f"https://unitedstates.github.io/images/congress/225x275/{bioguide}.jpg"
            if bioguide
            else None
        ),
    }


async def lookup_geography(client: httpx.AsyncClient, zip_code: str) -> dict:
    ZIP_ERROR_MSG = 'No location found for that ZIP code'
    zp_resp = await client.get(ZIPPOPOTAM.format(zip=zip_code), timeout=15)
    if zp_resp.status_code != 200:
        raise HTTPException(status_code=404, detail=ZIP_ERROR_MSG)
    places = zp_resp.json().get("places") or []
    if not places:
        raise HTTPException(status_code=404, detail=ZIP_ERROR_MSG)

    place = places[0]
    city = place.get("place name")
    state_abbr = place.get("state abbreviation")

    resp = await client.get(
        CENSUS_GEOCODER,
        params={
            "x": place["longitude"],
            "y": place["latitude"],
            "benchmark": "Public_AR_Current",
            "vintage": "Current_Current",
            "format": "json",
        },
        timeout=30,
    )
    resp.raise_for_status()
    result = resp.json().get("result", {})
    geos = result.get("geographies") or {}
    if not geos:
        matches = result.get("addressMatches") or []
        geos = matches[0].get("geographies", {}) if matches else {}
    if not geos:
        raise HTTPException(status_code=404, detail="No location found for that ZIP code")

    states = geos.get("States") or []
    cd_districts = next(
        (v for k, v in geos.items() if "Congressional Districts" in k), None
    ) or []
    if not states:
        raise HTTPException(status_code=404, detail="No location found for that ZIP code")

    state = states[0]
    state_name = state.get("NAME")
    cd = None
    if cd_districts:
        cd = next(
            (
                v
                for k, v in cd_districts[0].items()
                if k.startswith("CD") and k[2:].isdigit()
            ),
            None,
        )
    county = (geos.get("Counties") or [{}])[0].get("NAME")

    return {
        "zip": zip_code,
        "city": city,
        "stateAbbr": state_abbr,
        "stateName": state_name,
        "county": county,
        "congressionalDistrict": cd,
    }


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
            if ttype == "sen":
                officials.append(official_from_legislator(leg, term))
            elif ttype in ("rep", "del", "repNonvoting") and (
                term.get("district") == district_num
                or (district_num == 98 and term.get("district") == 0)
            ):
                officials.append(official_from_legislator(leg, term))

    if not officials:
        raise HTTPException(status_code=404, detail="No officials found for that ZIP code")

    return {
        "zip": zip_code,
        "location": {
            "city": geo["city"],
            "stateAbbr": state,
            "stateName": geo["stateName"],
            "county": geo["county"],
            "congressionalDistrict": geo["congressionalDistrict"],
        },
        "officials": officials,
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

        stats_resp, votes_resp = await _gather_bw(client, bioguide)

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
            votes.append(
                {
                    "date": v.get("voted_at"),
                    "position": v.get("position"),
                    "billId": bill.get("id"),
                    "billTitle": bill.get("title"),
                    "billUrl": bill.get("source_url"),
                    "policyArea": bill.get("policy_area"),
                    "rollCallUrl": v.get("source_url"),
                }
            )

    name = leg.get("name") or {}
    bio = leg.get("bio") or {}
    ids = leg.get("id") or {}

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
        "photoUrl": (
            f"https://unitedstates.github.io/images/congress/225x275/{bioguide}.jpg"
        ),
        "officialWebsite": (current or {}).get("url"),
        "contactUrl": (current or {}).get("contact_form"),
        "birthday": bio.get("birthday"),
        "gender": bio.get("gender"),
        "totalYears": total_years,
        "terms": history,
        "votingStats": stats,
        "recentVotes": votes,
        "sources": {
            "congress": f"https://www.congress.gov/member/{bioguide}",
            "wikipedia": (
                f"https://en.wikipedia.org/wiki/{quote(ids['wikipedia'])}"
                if ids.get("wikipedia")
                else None
            ),
        },
    }


async def _gather_bw(client: httpx.AsyncClient, bioguide: str):
    return await asyncio.gather(
        ballotwatch_get(client, f"/members/{bioguide}/stats"),
        ballotwatch_get(client, f"/members/{bioguide}/votes?limit=25"),
    )


DFA_GROUPS = ["TopPt1", "RemainingTop1", "Next9", "Next40", "Bottom50"]

# Inauguration-day terms, used to annotate the wealth division time series.
PRESIDENTS = [
    {"name": "Ronald Reagan", "party": "Republican", "start": "1981-01-20", "end": "1989-01-20"},
    {"name": "George H. W. Bush", "party": "Republican", "start": "1989-01-20", "end": "1993-01-20"},
    {"name": "Bill Clinton", "party": "Democratic", "start": "1993-01-20", "end": "2001-01-20"},
    {"name": "George W. Bush", "party": "Republican", "start": "2001-01-20", "end": "2009-01-20"},
    {"name": "Barack Obama", "party": "Democratic", "start": "2009-01-20", "end": "2017-01-20"},
    {"name": "Donald Trump", "party": "Republican", "start": "2017-01-20", "end": "2021-01-20"},
    {"name": "Joe Biden", "party": "Democratic", "start": "2021-01-20", "end": "2025-01-20"},
    {"name": "Donald Trump", "party": "Republican", "start": "2025-01-20", "end": None},
]


def _quarter_bounds(label: str) -> tuple[dt.date, dt.date] | None:
    try:
        year_s, q_s = label.split(":")
        year, quarter = int(year_s), int(q_s[1:])
    except (ValueError, IndexError):
        return None
    if not 1 <= quarter <= 4:
        return None
    start_month = (quarter - 1) * 3 + 1
    start = dt.date(year, start_month, 1)
    end_month = start_month + 2
    end = (
        dt.date(year, 12, 31)
        if end_month == 12
        else dt.date(year, end_month + 1, 1) - dt.timedelta(days=1)
    )
    return start, end


async def get_wealth_shares(client: httpx.AsyncClient) -> list[dict]:
    global _wealth_cache
    if _wealth_cache is not None:
        return _wealth_cache
    resp = await client.get(DFA_ZIP_URL, timeout=60)
    resp.raise_for_status()
    with zipfile.ZipFile(io.BytesIO(resp.content)) as zf:
        with zf.open("dfa-networth-shares.csv") as f:
            rows = csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig"))
            quarters: dict[str, dict] = {}
            for row in rows:
                category = (row.get("Category") or "").strip()
                if category not in DFA_GROUPS:
                    continue
                try:
                    value = float(row.get("Net worth") or "")
                except ValueError:
                    continue
                quarter = quarters.setdefault(row["Date"].strip(), {"shares": {}})
                quarter["shares"][category] = value
    series = []
    for label, quarter in quarters.items():
        bounds = _quarter_bounds(label)
        if bounds is None:
            continue
        start, end = bounds
        series.append(
            {
                "label": label,
                "start": start.isoformat(),
                "end": end.isoformat(),
                "shares": quarter["shares"],
            }
        )
    series.sort(key=lambda q: q["start"])
    _wealth_cache = series
    return series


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


EXECUTIVE_OFFICIALS = [
    {
        "role": "President of the United States",
        "name": "Donald J. Trump",
        "party": "Republican",
        "term": "2025–2029",
        "photo": "Official_Presidential_Portrait_of_President_Donald_J._Trump_(2025).jpg",
        "wikipedia": "Donald Trump",
        "whitehouse": "https://www.whitehouse.gov/administration/donald-j-trump/",
    },
    {
        "role": "Vice President of the United States",
        "name": "JD Vance",
        "party": "Republican",
        "term": "2025–2029",
        "photo": "March_2026_Official_Vice_Presidential_Portrait_of_JD_Vance_(medium_crop)_(2).jpg",
        "wikipedia": "JD Vance",
        "whitehouse": "https://www.whitehouse.gov/administration/jd-vance/",
    },
]


def commons_file_url(filename: str) -> str:
    return f"https://commons.wikimedia.org/wiki/Special:FilePath/{quote(filename)}?width=400"


@router.get("/api/executive")
async def get_executive():
    officials = [
        {
            "role": o["role"],
            "name": o["name"],
            "party": o["party"],
            "term": o["term"],
            "photoUrl": commons_file_url(o["photo"]),
            "officialWebsite": o["whitehouse"],
            "wikipediaUrl": f"https://en.wikipedia.org/wiki/{quote(o['wikipedia'].replace(' ', '_'))}",
        }
        for o in EXECUTIVE_OFFICIALS
    ]
    return {"officials": officials}
