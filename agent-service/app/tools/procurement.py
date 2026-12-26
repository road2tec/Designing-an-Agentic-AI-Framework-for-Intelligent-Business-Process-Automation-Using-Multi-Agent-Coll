import math
from typing import Any


def exponential_smoothing_forecast(
    history: list[float | int],
    *,
    alpha: float = 0.3,
    initial_forecast: float | None = None,
) -> float:
    """
    Exponential smoothing: F(t+1) = alpha * D(t) + (1 - alpha) * F(t).
    If initial_forecast is provided with a single demand D, computes one step.
    """
    if not history:
        return 0.0
    if initial_forecast is not None and len(history) == 1:
        return round(alpha * float(history[0]) + (1.0 - alpha) * float(initial_forecast), 4)

    forecast = float(initial_forecast) if initial_forecast is not None else float(history[0])
    start_idx = 0 if initial_forecast is not None else 1
    for demand in history[start_idx:]:
        forecast = alpha * float(demand) + (1.0 - alpha) * forecast
    return round(forecast, 4)


def compute_reorder_point(
    *,
    d: float,
    lead_time_days: int,
    sigma: float,
    z: float = 1.65,
) -> int:
    """ROP = ceil(d * L + z * sigma * sqrt(L))."""
    raw = d * lead_time_days + z * sigma * math.sqrt(lead_time_days)
    return math.ceil(raw)


def compute_order_quantity(
    *,
    d: float,
    lead_time_days: int,
    review_period_days: int,
    sigma: float,
    current_stock: int,
    z: float = 1.65,
) -> int:
    """Order qty = ceil(max(0, d * (L + R) + z * sigma * sqrt(L) - stock))."""
    raw = (
        d * (lead_time_days + review_period_days)
        + z * sigma * math.sqrt(lead_time_days)
        - current_stock
    )
    return math.ceil(max(0.0, raw))


def score_suppliers(candidates: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """
    Supplier score:
    0.5 * (1 - price / maxPrice) + 0.3 * rating_scaled + 0.2 * (1 - lead / maxLead)
    where rating_scaled is in [0, 1] (if > 1, divided by 5.0).
    """
    if not candidates:
        return []

    max_price = max(float(c["price"]) for c in candidates) or 1.0
    max_lead = max(float(c["lead_time_days"]) for c in candidates) or 1.0

    scored: list[dict[str, Any]] = []
    for c in candidates:
        price = float(c["price"])
        raw_rating = float(c["rating"])
        rating_scaled = raw_rating / 5.0 if raw_rating > 1.0 else raw_rating
        lead = float(c["lead_time_days"])

        score = (
            0.5 * (1.0 - price / max_price)
            + 0.3 * rating_scaled
            + 0.2 * (1.0 - lead / max_lead)
        )
        scored.append({**c, "score": round(score, 3)})

    scored.sort(key=lambda item: item["score"], reverse=True)
    return scored
