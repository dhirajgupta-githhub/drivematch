"""Scores cars from 0 to 100 on five factors, then ranks them by the user's priorities."""
from bisect import bisect_left, bisect_right
from collections.abc import Callable, Iterable

from .cars import Car

FACTORS = ["price", "safety", "performance", "space", "running_cost"]

# When a maker does not publish a figure, the factor counts as slightly below average.
# This stops a car from ranking first only because its data is missing.
UNKNOWN_SCORE = 40


def cost_per_km(car: Car, energy_prices: dict[str, float]) -> float | None:
    """Rupees of fuel or electricity per km, using the maker's claimed figures."""
    if car.fuel == "electric":
        if car.battery_kwh and car.range_km:
            return car.battery_kwh / car.range_km * energy_prices["electric"]
        return None
    if car.fuel == "cng":
        return energy_prices["cng"] / car.mileage_km_per_kg if car.mileage_km_per_kg else None
    if not car.mileage_kmpl:
        return None
    fuel = "diesel" if car.fuel == "diesel" else "petrol"  # hybrids burn petrol
    return energy_prices[fuel] / car.mileage_kmpl


def safety_score(car: Car) -> float | None:
    """The crash test is worth 60 points (adults 36, children 24) and six airbags 40.

    A car that was not tested gets the airbag points only, scaled to a maximum of 60.
    """
    if car.airbags is None and car.ncap_stars is None:
        return None
    airbags = min(car.airbags or 0, 6) / 6
    if car.ncap_stars is None:
        return airbags * 60
    if car.ncap_adult is None or car.ncap_child is None:
        return car.ncap_stars / 5 * 60 + airbags * 40
    return car.ncap_adult / 32 * 36 + car.ncap_child / 49 * 24 + airbags * 40


def percentiles(cars: list[Car], value: Callable[[Car], float | None],
                lower_is_better: bool = False) -> dict[str, float]:
    """Where each car stands among the others, 0 to 100. Equal values get equal scores."""
    known = {car.id: v for car in cars if (v := value(car)) is not None}
    ordered = sorted(known.values())
    result = {}
    for car_id, v in known.items():
        position = (bisect_left(ordered, v) + bisect_right(ordered, v)) / 2
        score = position / len(ordered) * 100
        result[car_id] = 100 - score if lower_is_better else score
    return result


def average(scores: Iterable[float | None]) -> float | None:
    known = [s for s in scores if s is not None]
    return sum(known) / len(known) if known else None


def rank(cars: list[Car], weights: dict[str, float],
         energy_prices: dict[str, float]) -> list[dict]:
    """Best match first. Each result carries its factor scores, so the ranking can be explained."""
    price = percentiles(cars, lambda c: c.price, lower_is_better=True)
    power = percentiles(cars, lambda c: c.power_ps)
    torque = percentiles(cars, lambda c: c.torque_nm)
    wheelbase = percentiles(cars, lambda c: c.wheelbase_mm)
    boot = percentiles(cars, lambda c: c.boot_litres)
    running = percentiles(cars, lambda c: cost_per_km(c, energy_prices), lower_is_better=True)

    total_weight = sum(weights[f] for f in FACTORS)
    if total_weight == 0:
        weights, total_weight = dict.fromkeys(FACTORS, 1), len(FACTORS)

    results = []
    for car in cars:
        scores = {
            "price": price[car.id],
            "safety": safety_score(car),
            "performance": average([power.get(car.id), torque.get(car.id)]),
            "space": average([wheelbase.get(car.id), boot.get(car.id)]),
            "running_cost": running.get(car.id),
        }
        total = sum(weights[f] * (UNKNOWN_SCORE if scores[f] is None else scores[f])
                    for f in FACTORS) / total_weight
        results.append({
            "car": car,
            "score": round(total, 1),
            "factors": {f: None if s is None else round(s) for f, s in scores.items()},
        })
    results.sort(key=lambda r: (-r["score"], r["car"].price, r["car"].id))
    return results


def best_per_model(results: list[dict]) -> list[dict]:
    """Keep the best variant of each model, so one model cannot fill the whole list."""
    best: dict[tuple[str, str], dict] = {}
    for result in results:
        key = (result["car"].brand, result["car"].model)
        if key in best:
            best[key]["other_variants"] += 1
        else:
            best[key] = {**result, "other_variants": 0}
    return list(best.values())
