"""Predicts what a new car will sell for later, using the model from tools/train_resale.py."""
import json
import math

from .cars import DATA_FILE, Car

MODEL = json.loads((DATA_FILE.parent / "resale_model.json").read_text(encoding="utf-8"))
MAX_YEARS = 10


def share_left(car: Car, years: int, km_per_year: int) -> float:
    """The part of today's new price that is left, for a car sold by its first owner."""
    weights = MODEL["weights"]
    fuel = "petrol" if car.fuel == "hybrid" else car.fuel  # no used hybrids in the data
    total = (MODEL["intercept"]
             + weights["age"] * years
             + weights["age_squared"] * years ** 2
             + weights["km_10k"] * km_per_year * years / 10_000)
    for name in (f"brand_{car.brand}", f"model_{car.brand} {car.model}", f"fuel_{fuel}",
                 f"gearbox_{car.gearbox}", f"body_{car.body}"):
        total += weights.get(name, 0)  # an unknown brand or model counts as average
    return min(math.exp(total), 1)


def resale_values(car: Car, km_per_year: int) -> dict:
    years = []
    for year in range(1, MAX_YEARS + 1):
        value = car.price * share_left(car, year, km_per_year)
        years.append({"year": year, "value": round(value), "low": round(value * MODEL["low"]),
                      "high": round(min(value * MODEL["high"], car.price))})
    listings = MODEL["listings_per_model"].get(f"{car.brand} {car.model}", 0)
    known_brand = f"brand_{car.brand}" in MODEL["weights"]
    basis = "model" if listings >= 30 else "brand" if known_brand else "similar"
    return {"years": years, "listings": listings, "basis": basis}
