"""The CRM seed and the public site keep their own copy of the plans; they must not drift."""

import re
from pathlib import Path

from crm.demo import PLANS

SITE_PLANS = Path(__file__).resolve().parents[1] / "frontend/src/shared/demo-apartments.ts"


def test_site_and_crm_plans_match():
    found = re.findall(
        r"\{ rooms: (\d), areaM2: ([\d.]+), priceUzs: ([\d_]+) \}",
        SITE_PLANS.read_text(encoding="utf-8"),
    )
    site = [(int(rooms), float(area), int(price)) for rooms, area, price in found]

    assert site == [plan for block in PLANS for plan in block]
