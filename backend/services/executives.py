from urllib.parse import quote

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


def commons_file_url(filename: str) -> str:
    return f"https://commons.wikimedia.org/wiki/Special:FilePath/{quote(filename)}?width=400"


def list_executive_officials() -> list[dict]:
    return [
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
