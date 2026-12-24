import pytest
from fastapi.testclient import TestClient

from app.cars import load_cars, load_crash_tests
from app.main import app
from app.query import parse
from app.scoring import UNKNOWN_SCORE, cost_per_km, percentiles, rank, safety_score

client = TestClient(app)
CARS = load_cars()
ENERGY = {"petrol": 100, "diesel": 90, "cng": 80, "electric": 8}


def car_like(**wanted):
    return next(c for c in CARS if all(getattr(c, k) == v for k, v in wanted.items()))


def recommend(**search):
    response = client.post("/api/recommend", json=search)
    assert response.status_code == 200
    return response.json()


# Data

def test_ids_are_unique():
    assert len({c.id for c in CARS}) == len(CARS)


def test_every_car_can_be_compared():
    assert all(c.price > 0 and c.body and c.fuel and c.gearbox for c in CARS)
    assert all(c.seats is None or c.seats <= 9 for c in CARS)


def test_impossible_ranges_are_removed():
    assert all(c.range_km / c.battery_kwh <= 14 for c in CARS if c.range_km and c.battery_kwh)
    small = [c for c in CARS if c.model == "Nexon.ev" and c.battery_kwh == 30]
    assert small and all(c.range_km is None for c in small)


def test_strong_hybrids_are_not_listed_as_petrol():
    assert all(c.fuel == "hybrid" for c in CARS if "Strong Hybrid" in c.model)


# Understanding sentences

@pytest.mark.parametrize("sentence, expected", [
    ("safe 7 seater diesel SUV under 20 lakh",
     {"max_price": 2_000_000, "min_seats": 7, "fuels": ["diesel"], "bodies": ["SUV"],
      "priorities": ["safety"]}),
    ("automatic hatchback between 6 and 9 lakh",
     {"min_price": 600_000, "max_price": 900_000, "bodies": ["Hatchback"],
      "gearbox": "automatic"}),
    ("EV below 1.5 crore", {"max_price": 15_000_000, "fuels": ["electric"]}),
    ("petrol or CNG sedan, budget 12L",
     {"max_price": 1_200_000, "fuels": ["cng", "petrol"], "bodies": ["Sedan"]}),
    ("hello", {}),
])
def test_parse(sentence, expected):
    assert parse(sentence) == expected


# Scoring

def test_cheapest_car_gets_the_best_price_score():
    scores = percentiles(CARS, lambda c: c.price, lower_is_better=True)
    cheapest = min(CARS, key=lambda c: c.price)
    assert scores[cheapest.id] == max(scores.values())


def test_equal_values_get_equal_scores():
    scores = percentiles(CARS, lambda c: c.airbags)
    six = {round(scores[c.id], 6) for c in CARS if c.airbags == 6}
    assert len(six) == 1


def test_crash_rating_beats_airbags_alone():
    rated = car_like(ncap_stars=5, airbags=6)
    unrated = car_like(ncap_stars=None, airbags=6)
    assert 90 < safety_score(rated) <= 100
    assert safety_score(unrated) == 60


def test_better_crash_points_give_a_better_score():
    baleno, dzire = car_like(model="Baleno", airbags=6), car_like(model="Dzire", airbags=6)
    assert dzire.ncap_adult > baleno.ncap_adult and dzire.ncap_child > baleno.ncap_child
    assert safety_score(dzire) > safety_score(baleno)


def test_every_crash_test_matches_a_car():
    names = {(c.brand, c.model) for c in CARS}
    tests = load_crash_tests()
    assert set(tests) <= names
    for test in tests.values():
        assert 0 < float(test["adult_points"]) <= 32 and 0 < float(test["child_points"]) <= 49


def test_electric_cost_uses_battery_and_range():
    ev = next(c for c in CARS if c.fuel == "electric" and c.battery_kwh and c.range_km)
    assert cost_per_km(ev, ENERGY) == pytest.approx(ev.battery_kwh / ev.range_km * 8)


def test_missing_figures_are_scored_below_average():
    car = next(c for c in CARS if cost_per_km(c, ENERGY) is None)
    weights = {"price": 0, "safety": 0, "performance": 0, "space": 0, "running_cost": 5}
    result = next(r for r in rank(CARS, weights, ENERGY) if r["car"] is car)
    assert result["factors"]["running_cost"] is None
    assert result["score"] == UNKNOWN_SCORE


# API

def test_filters_are_respected():
    data = recommend(max_price=2_000_000, min_seats=7, fuels=["diesel"], gearbox="automatic")
    assert data["results"]
    for result in data["results"]:
        car = result["car"]
        assert car["price"] <= 2_000_000 and car["seats"] >= 7
        assert car["fuel"] == "diesel" and car["gearbox"] == "automatic"


def test_each_model_appears_once_and_best_is_first():
    results = recommend(limit=50)["results"]
    names = [(r["car"]["brand"], r["car"]["model"]) for r in results]
    assert len(set(names)) == len(names)
    scores = [r["score"] for r in results]
    assert scores == sorted(scores, reverse=True)


def test_priorities_change_the_ranking():
    zero = {"price": 0, "safety": 0, "performance": 0, "space": 0, "running_cost": 0}
    cheap = recommend(weights={**zero, "price": 5})["results"][0]["car"]
    fast = recommend(weights={**zero, "performance": 5})["results"][0]["car"]
    assert cheap["price"] == min(c.price for c in CARS)
    assert fast["price"] > cheap["price"]


def test_best_by_fuel_gives_one_car_per_fuel():
    cars = client.post("/api/best-by-fuel",
                       json={"max_price": 2_500_000, "fuels": ["diesel"]}).json()
    assert [c["fuel"] for c in cars] == ["petrol", "diesel", "cng", "hybrid", "electric"]
    assert all(c["price"] <= 2_500_000 and c["cost_per_km"] for c in cars)


def test_no_match_returns_an_empty_list():
    assert recommend(max_price=1)["results"] == []


def test_all_zero_weights_still_work():
    zero = dict.fromkeys(["price", "safety", "performance", "space", "running_cost"], 0)
    assert recommend(weights=zero)["results"]


def test_bad_input_is_rejected():
    assert client.post("/api/recommend", json={"min_seats": 99}).status_code == 422


def test_find_and_get_a_car():
    found = client.get("/api/cars", params={"q": "tata nexon"}).json()
    assert found and all(c["model"].startswith("Nexon") for c in found)
    assert client.get(f"/api/cars/{found[0]['id']}").json()["id"] == found[0]["id"]
    assert client.get("/api/cars", params={"q": "skoda"}).json()  # listed as Škoda
    assert client.get("/api/cars/nope").status_code == 404
