"""The web API. It also serves the built React app."""
import json
from pathlib import Path
from typing import Annotated, Literal

from fastapi import FastAPI, HTTPException, Query
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from .cars import DATA_FILE, Car, load_cars, plain
from .query import parse
from .resale import resale_values
from .rooms import create_router
from .scoring import best_per_model, cost_per_km, rank

app = FastAPI(title="DriveMatch API")

CARS = load_cars()
BY_ID = {car.id: car for car in CARS}
WORLD_EVS = json.loads((DATA_FILE.parent / "world_evs.json").read_text(encoding="utf-8"))
FUEL_ORDER = ["petrol", "diesel", "cng", "hybrid", "electric"]

Weight = Annotated[float, Field(ge=0, le=5)]
Price = Annotated[float, Field(gt=0, le=1000)]


class Weights(BaseModel):
    price: Weight = 3
    safety: Weight = 3
    performance: Weight = 3
    space: Weight = 3
    running_cost: Weight = 3


class EnergyPrices(BaseModel):
    """Assumed prices: rupees per litre, per kg of CNG and per unit of electricity."""
    petrol: Price = 100
    diesel: Price = 90
    cng: Price = 80
    electric: Price = 8


class Search(BaseModel):
    min_price: int = Field(0, ge=0)
    max_price: int | None = Field(None, gt=0)
    min_seats: int | None = Field(None, ge=2, le=9)
    fuels: list[str] = []
    bodies: list[str] = []
    gearbox: Literal["manual", "automatic"] | None = None
    weights: Weights = Weights()
    energy: EnergyPrices = EnergyPrices()
    limit: int = Field(12, ge=1, le=50)


def with_cost(car, energy: dict) -> dict:
    cost = cost_per_km(car, energy)
    return {**car.to_dict(), "cost_per_km": None if cost is None else round(cost, 2)}


@app.get("/api/options")
def options():
    return {
        "cars": len(CARS),
        "models": len({(c.brand, c.model) for c in CARS}),
        "brands": len({c.brand for c in CARS}),
        "fuels": sorted({c.fuel for c in CARS}),
        "bodies": sorted({c.body for c in CARS}),
    }


@app.get("/api/understand")
def understand(q: Annotated[str, Query(max_length=200)]):
    return parse(q)


def matching_cars(search: Search, use_fuel: bool = True) -> list[Car]:
    return [
        car for car in CARS
        if car.price >= search.min_price
        and (search.max_price is None or car.price <= search.max_price)
        and (search.min_seats is None or (car.seats or 0) >= search.min_seats)
        and (not use_fuel or not search.fuels or car.fuel in search.fuels)
        and (not search.bodies or car.body in search.bodies)
        and (search.gearbox is None or car.gearbox == search.gearbox)
    ]


@app.post("/api/recommend")
def recommend(search: Search):
    matching = matching_cars(search)
    energy = search.energy.model_dump()
    models = best_per_model(rank(matching, search.weights.model_dump(), energy))
    return {
        "matching_cars": len(matching),
        "matching_models": len(models),
        "results": [{**r, "car": with_cost(r["car"], energy)} for r in models[:search.limit]],
    }


@app.post("/api/best-by-fuel")
def best_by_fuel(search: Search):
    """The best match for each fuel, to compare petrol, diesel, CNG, hybrid and electric.

    Cars with a published running cost come first, because this comparison depends on it.
    """
    energy = search.energy.model_dump()
    ranked = rank(matching_cars(search, use_fuel=False), search.weights.model_dump(), energy)
    ranked.sort(key=lambda r: cost_per_km(r["car"], energy) is None)
    best: dict[str, dict] = {}
    for result in ranked:
        best.setdefault(result["car"].fuel, result)
    return [with_cost(best[fuel]["car"], energy) for fuel in FUEL_ORDER if fuel in best]


@app.get("/api/cars")
def find_cars(q: Annotated[str, Query(min_length=2, max_length=80)]):
    """Look up cars by name. Every word must appear somewhere in the name."""
    words = plain(q).split()
    found = [c for c in CARS
             if all(w in plain(f"{c.brand} {c.model} {c.variant} {c.fuel}") for w in words)]
    return [with_cost(c, EnergyPrices().model_dump()) for c in found[:20]]


@app.get("/api/cars/{car_id}")
def get_car(car_id: str):
    if car_id not in BY_ID:
        raise HTTPException(404, "Car not found")
    return with_cost(BY_ID[car_id], EnergyPrices().model_dump())


@app.get("/api/cars/{car_id}/resale")
def get_resale(car_id: str, km_per_year: Annotated[int, Query(ge=0, le=100_000)] = 12_000):
    if car_id not in BY_ID:
        raise HTTPException(404, "Car not found")
    return resale_values(BY_ID[car_id], km_per_year)


@app.get("/api/world-evs")
def world_evs():
    return WORLD_EVS


app.include_router(create_router(set(BY_ID)))

STATIC = Path(__file__).parent.parent / "static"
if STATIC.exists():
    app.mount("/", StaticFiles(directory=STATIC, html=True), name="site")
