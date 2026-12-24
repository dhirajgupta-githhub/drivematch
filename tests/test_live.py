import pytest
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from app.main import CARS, app

client = TestClient(app)
A, B, C = (car.id for car in CARS[:3])


def new_room(*cars):
    return client.post("/api/rooms", json={"cars": list(cars)}).json()["room"]


def join(room, person):
    return client.websocket_connect(f"/api/rooms/{room}/live?person={person}")


def test_changes_and_votes_reach_everyone():
    room = new_room(A, B)
    with join(room, "asha") as asha:
        assert asha.receive_json() == {
            "cars": [A, B], "people": 1, "votes": {A: 0, B: 0}, "my_vote": None}
        with join(room, "ravi") as ravi:
            assert ravi.receive_json()["people"] == 2
            assert asha.receive_json()["people"] == 2

            ravi.send_json({"type": "vote", "car": B})
            assert asha.receive_json() == {
                "cars": [A, B], "people": 2, "votes": {A: 0, B: 1}, "my_vote": None}
            assert ravi.receive_json()["my_vote"] == B

            # Changing a vote moves it, and removing a car removes its votes
            ravi.send_json({"type": "vote", "car": A})
            assert asha.receive_json()["votes"] == {A: 1, B: 0}
            asha.send_json({"type": "cars", "cars": [B, C]})
            ravi.receive_json()
            assert ravi.receive_json()["votes"] == {B: 0, C: 0}
            asha.receive_json()
        assert asha.receive_json()["people"] == 1


def test_bad_messages_are_ignored():
    with join(new_room(A), "asha") as asha:
        asha.receive_json()
        for bad in ["not json", "[]", '{"type": "vote", "car": "nope"}', '{"type": "vote", "car": []}',
                    '{"type": "cars", "cars": 5}', "x" * 5000]:
            asha.send_text(bad)
        asha.send_json({"type": "vote", "car": A})
        assert asha.receive_json()["votes"] == {A: 1}


def test_unknown_cars_are_left_out():
    with join(new_room(A, "nope", A), "asha") as asha:
        assert asha.receive_json()["cars"] == [A]


def test_unknown_room_is_closed():
    with join("nope", "asha") as asha, pytest.raises(WebSocketDisconnect) as closed:
        asha.receive_json()
    assert closed.value.code == 4404


def test_world_evs_are_plausible():
    cars = client.get("/api/world-evs").json()
    assert len({c["id"] for c in cars}) == len(cars) > 400
    for car in cars:
        assert car["ranges"] and max(car["ranges"].values()) / car["battery_kwh"] <= 15
