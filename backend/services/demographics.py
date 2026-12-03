import csv
import datetime as dt
import io
import zipfile

import httpx
from fastapi import HTTPException

CENSUS_GEOCODER = "https://geocoding.geo.census.gov/geocoder/geographies/coordinates"
ZIPPOPOTAM = "https://api.zippopotam.us/us/{zip}"
DFA_ZIP_URL = "https://www.federalreserve.gov/releases/z1/dataviz/download/zips/dfa.zip"

DFA_GROUPS = ["TopPt1", "RemainingTop1", "Next9", "Next40", "Bottom50"]

_wealth_cache: list[dict] | None = None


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


def location_summary(geo: dict) -> dict:
    return {
        "city": geo["city"],
        "stateAbbr": geo["stateAbbr"],
        "stateName": geo["stateName"],
        "county": geo["county"],
        "congressionalDistrict": geo["congressionalDistrict"],
    }


def official_demographics(leg: dict) -> dict:
    bio = leg.get("bio") or {}
    return {
        "birthday": bio.get("birthday"),
        "gender": bio.get("gender"),
    }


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
