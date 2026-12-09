"""Unit tests for the backend. Run with: .venv/bin/python -m unittest test_routes -v

Note: tests drive coroutines with a manually managed event loop rather than
asyncio.run()/IsolatedAsyncioTestCase, whose runner teardown segfaults on this
machine's Python 3.14 build.
"""

import asyncio
import datetime as dt
import unittest
from unittest.mock import AsyncMock, patch

import httpx
from fastapi import HTTPException

import routes
from services import demographics, legislators


def run(coro):
    loop = asyncio.new_event_loop()
    try:
        return loop.run_until_complete(coro)
    finally:
        loop.close()


def make_legislator(bioguide="A000001", terms=None):
    return {
        "id": {"bioguide": bioguide, "wikipedia": "Example Person"},
        "name": {"official_full": "Example Person", "first": "Example", "last": "Person"},
        "bio": {"birthday": "1970-01-01", "gender": "M"},
        "terms": terms or [],
    }


def make_term(**overrides):
    term = {
        "type": "rep",
        "state": "CA",
        "district": 12,
        "party": "Democratic",
        "start": "2023-01-03",
        "end": "2025-01-03",
        "url": "https://example.gov",
        "contact_form": "https://example.gov/contact",
    }
    term.update(overrides)
    return term


class TestHelpers(unittest.TestCase):
    def test_term_is_current(self):
        today = dt.date.today().isoformat()
        self.assertTrue(legislators.term_is_current({"start": "2020-01-01", "end": today}))
        self.assertTrue(legislators.term_is_current({"start": today, "end": "2999-01-01"}))
        self.assertFalse(legislators.term_is_current({"start": "2020-01-01", "end": "2020-12-31"}))
        self.assertFalse(legislators.term_is_current({"start": "2999-01-01", "end": "2999-12-31"}))

    def test_years_between(self):
        self.assertEqual(legislators.years_between("2020-01-01", "2022-01-01"), 2.0)
        self.assertEqual(
            legislators.years_between("2020-01-01", ""),
            legislators.years_between("2020-01-01", dt.date.today().isoformat()),
        )
        self.assertEqual(legislators.years_between("bad", "2020-01-01"), 0.0)
        self.assertEqual(legislators.years_between("2022-01-01", "2020-01-01"), 0.0)

    def test_quarter_bounds(self):
        start, end = demographics._quarter_bounds("2020:Q1")
        self.assertEqual((start, end), (dt.date(2020, 1, 1), dt.date(2020, 3, 31)))
        start, end = demographics._quarter_bounds("2021:Q4")
        self.assertEqual((start, end), (dt.date(2021, 10, 1), dt.date(2021, 12, 31)))
        self.assertIsNone(demographics._quarter_bounds("not-a-quarter"))
        self.assertIsNone(demographics._quarter_bounds("2020:Q5"))

    def test_official_from_legislator(self):
        leg = make_legislator()
        o = legislators.official_from_legislator(leg, make_term())
        self.assertEqual(o["bioguide"], "A000001")
        self.assertEqual(o["name"], "Example Person")
        self.assertEqual(o["role"], "Representative")
        self.assertEqual(o["district"], 12)
        self.assertIn("A000001.jpg", o["photoUrl"])

        sen = legislators.official_from_legislator(leg, make_term(type="sen", district=None))
        self.assertEqual(sen["role"], "Senator")

    def test_sanitize_url(self):
        self.assertEqual(
            legislators.sanitize_url("https://example.gov/x"), "https://example.gov/x"
        )
        self.assertEqual(
            legislators.sanitize_url("http://example.gov"), "http://example.gov"
        )
        for bad in [
            "javascript:alert(1)",
            "data:text/html,<script>alert(1)</script>",
            "//example.gov/path",
            "notaurl",
            "",
            None,
        ]:
            self.assertIsNone(legislators.sanitize_url(bad))

    def test_build_term_history(self):
        leg = make_legislator(terms=[
            make_term(start="2023-01-03", end="2025-01-03"),
            make_term(type="sen", district=None, start="2019-01-03", end="2023-01-03"),
        ])
        history = legislators.build_term_history(leg)
        self.assertEqual(len(history), 2)
        self.assertEqual(history[0]["chamber"], "Senate")  # sorted by start
        self.assertEqual(history[1]["chamber"], "House")
        self.assertIn("years", history[0])


class TestRoutes(unittest.TestCase):
    def test_executive(self):
        data = run(routes.get_executive())
        officials = data["officials"]
        self.assertEqual(len(officials), 2)
        self.assertTrue(all(o["photoUrl"] for o in officials))
        self.assertTrue(all(o["wikipediaUrl"] for o in officials))

    def test_wealth_division_bad_dates(self):
        with self.assertRaises(HTTPException) as cm:
            run(routes.get_wealth_division(start="x", end="2020-01-01"))
        self.assertEqual(cm.exception.status_code, 400)
        with self.assertRaises(HTTPException) as cm:
            run(routes.get_wealth_division(start="2020-02-01", end="2020-01-01"))
        self.assertEqual(cm.exception.status_code, 400)

    def test_wealth_division_filters_and_summarizes(self):
        series = [
            {"label": "2019:Q4", "start": "2019-10-01", "end": "2019-12-31",
             "shares": {"TopPt1": 20.0, "RemainingTop1": 10.0, "Next9": 20.0, "Next40": 30.0, "Bottom50": 20.0}},
            {"label": "2020:Q1", "start": "2020-01-01", "end": "2020-03-31",
             "shares": {"TopPt1": 25.0, "RemainingTop1": 10.0, "Next9": 20.0, "Next40": 30.0, "Bottom50": 15.0}},
            {"label": "2020:Q2", "start": "2020-04-01", "end": "2020-06-30",
             "shares": {"TopPt1": 30.0, "RemainingTop1": 10.0, "Next9": 20.0, "Next40": 30.0, "Bottom50": 10.0}},
            {"label": "2021:Q1", "start": "2021-01-01", "end": "2021-03-31",
             "shares": {"TopPt1": 35.0, "RemainingTop1": 10.0, "Next9": 20.0, "Next40": 30.0, "Bottom50": 5.0}},
        ]
        with patch.object(routes, "get_wealth_shares", new=AsyncMock(return_value=series)):
            data = run(routes.get_wealth_division(start="2020-01-01", end="2020-12-31"))
        self.assertEqual(len(data["points"]), 2)  # only 2020 quarters overlap
        self.assertEqual(data["points"][0]["label"], "2020:Q1")
        summary = {row["group"]: row for row in data["summary"]}
        self.assertEqual(summary["TopPt1"]["change"], 5.0)
        self.assertEqual(summary["Bottom50"]["change"], -5.0)
        self.assertIn("presidents", data)
        self.assertTrue(data["source"])

    def test_wealth_division_empty(self):
        with patch.object(routes, "get_wealth_shares", new=AsyncMock(return_value=[])):
            data = run(routes.get_wealth_division(start="1900-01-01", end="1901-01-01"))
        self.assertEqual(data["points"], [])

    def test_wealth_division_source_failure(self):
        with patch.object(
            routes, "get_wealth_shares",
            new=AsyncMock(side_effect=httpx.ConnectError("down")),
        ):
            with self.assertRaises(HTTPException) as cm:
                run(routes.get_wealth_division(start="2020-01-01", end="2020-12-31"))
        self.assertEqual(cm.exception.status_code, 502)

    def test_officials_rejects_non_digit_zip(self):
        with self.assertRaises(HTTPException) as cm:
            run(routes.get_officials(zip="abcde"))
        self.assertEqual(cm.exception.status_code, 400)

    def test_officials_happy_path(self):
        today = dt.date.today().isoformat()
        geo = {"zip": "90210", "city": "Beverly Hills", "stateAbbr": "CA",
               "stateName": "California", "county": "Los Angeles", "congressionalDistrict": "12"}
        terms = [make_term(start="2023-01-03", end=today)]
        with patch.object(routes, "lookup_geography", new=AsyncMock(return_value=geo)), \
             patch.object(routes, "get_legislators", new=AsyncMock(return_value=[make_legislator(terms=terms)])):
            data = run(routes.get_officials(zip="90210"))
        self.assertEqual(data["location"]["stateAbbr"], "CA")
        self.assertEqual(len(data["officials"]), 1)
        self.assertEqual(data["officials"][0]["bioguide"], "A000001")

    def test_officials_no_match_404(self):
        today = dt.date.today().isoformat()
        geo = {"zip": "00000", "city": None, "stateAbbr": "WY",
               "stateName": "Wyoming", "county": None, "congressionalDistrict": "0"}
        terms = [make_term(state="CA", start="2023-01-03", end=today)]
        with patch.object(routes, "lookup_geography", new=AsyncMock(return_value=geo)), \
             patch.object(routes, "get_legislators", new=AsyncMock(return_value=[make_legislator(terms=terms)])):
            with self.assertRaises(HTTPException) as cm:
                run(routes.get_officials(zip="00000"))
        self.assertEqual(cm.exception.status_code, 404)

    def test_official_detail(self):
        today = dt.date.today().isoformat()
        leg = make_legislator(terms=[make_term(start="2023-01-03", end=today)])

        async def fake_gather(client, bioguide):
            return (
                {"data": {"id": "A000001", "photo_url": "https://example.gov/p.jpg",
                          "source_url": "https://example.gov/member"}},
                {"data": {"stats": [{"congress": 118, "total_votes": 100,
                                     "yea_count": 90, "nay_count": 5,
                                     "present_count": 1, "not_voting_count": 4,
                                     "party_loyalty_pct": 95.0}]}},
                {"data": [
                    {"voted_at": "2026-01-01", "position": "Yea",
                     "source_url": "javascript:alert(1)",
                     "bill": {"id": "b1", "title": "T",
                              "source_url": "https://congress.gov/bill/1"}},
                ]},
            )

        with patch.object(routes, "get_legislators", new=AsyncMock(return_value=[leg])), \
             patch.object(routes, "gather_bw", new=fake_gather):
            data = run(routes.get_official("a000001"))
        self.assertEqual(data["bioguide"], "A000001")
        self.assertEqual(data["votingStats"]["yea"], 90)
        self.assertEqual(len(data["terms"]), 1)
        self.assertEqual(data["photoUrl"], "https://example.gov/p.jpg")
        self.assertEqual(data["sources"]["congress"], "https://example.gov/member")
        vote = data["recentVotes"][0]
        self.assertEqual(vote["billUrl"], "https://congress.gov/bill/1")
        self.assertIsNone(vote["rollCallUrl"])

    def test_official_detail_404(self):
        with patch.object(routes, "get_legislators", new=AsyncMock(return_value=[make_legislator()])):
            with self.assertRaises(HTTPException) as cm:
                run(routes.get_official("ZZZ999"))
        self.assertEqual(cm.exception.status_code, 404)


if __name__ == "__main__":
    unittest.main()
