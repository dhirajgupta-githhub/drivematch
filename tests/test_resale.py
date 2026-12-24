from fastapi.testclient import TestClient

from app.main import CARS, app
from app.resale import MODEL, resale_values, share_left

client = TestClient(app)


def test_every_car_loses_value_every_year():
    for car in CARS:
        values = [y["value"] for y in resale_values(car, 12_000)["years"]]
        assert values == sorted(values, reverse=True)
        assert 0 < values[-1] < values[0] <= car.price


def test_more_driving_lowers_the_value():
    assert share_left(CARS[0], 5, 30_000) < share_left(CARS[0], 5, 5_000)


def test_prediction_is_inside_its_range():
    for car in CARS[::50]:
        assert all(y["low"] < y["value"] <= y["high"] for y in resale_values(car, 12_000)["years"])


def test_model_beats_guessing_by_age():
    error = MODEL["error"]
    assert error["seen_models"]["percent"] < error["baseline"]["percent"]
    assert error["new_models"]["percent"] < error["baseline"]["percent"]


def test_api():
    url = f"/api/cars/{CARS[0].id}/resale"
    assert len(client.get(url).json()["years"]) == 10
    assert client.get(url, params={"km_per_year": -1}).status_code == 422
    assert client.get("/api/cars/nope/resale").status_code == 404
