"""Geographic distance utilities for regional vendor ranking."""

from decimal import Decimal, ROUND_HALF_UP
import math
from typing import Optional

EARTH_RADIUS_KM = 6371.0
MAX_DISTANCE_KM = Decimal('9999.99')


def haversine_km(lat1, lon1, lat2, lon2) -> Optional[Decimal]:
    """Compute great-circle distance in kilometers rounded to 2 decimal places."""
    if None in (lat1, lon1, lat2, lon2):
        return None
    try:
        phi1 = math.radians(float(lat1))
        phi2 = math.radians(float(lat2))
        d_phi = math.radians(float(lat2) - float(lat1))
        d_lam = math.radians(float(lon2) - float(lon1))
    except (TypeError, ValueError):
        return None

    a = (
        math.sin(d_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lam / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))
    dist = Decimal(str(EARTH_RADIUS_KM * c)).quantize(
        Decimal('0.01'), rounding=ROUND_HALF_UP
    )
    return min(dist, MAX_DISTANCE_KM)
