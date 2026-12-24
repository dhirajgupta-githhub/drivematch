"""Live rooms: people with the same link see one shared comparison and vote together.

Rooms are kept in memory, so they end when the server restarts.
"""
import json
import secrets
import time
from dataclasses import dataclass, field

from fastapi import APIRouter, HTTPException, WebSocket, WebSocketDisconnect
from pydantic import BaseModel, Field, ValidationError

from .cars import MAX_COMPARE

MAX_ROOMS = 500
MAX_PEOPLE = 20
MAX_MESSAGE = 2000
EMPTY_ROOM_SECONDS = 3600
ROOM_NOT_FOUND, ROOM_FULL = 4404, 4409


class CarList(BaseModel):
    cars: list[str] = Field(max_length=MAX_COMPARE)


@dataclass
class Room:
    cars: list[str]
    people: dict[WebSocket, str] = field(default_factory=dict)  # connection -> person id
    votes: dict[str, str] = field(default_factory=dict)  # person id -> car id
    last_used: float = field(default_factory=time.monotonic)

    def state(self) -> dict:
        counts = {car: 0 for car in self.cars}
        for car in self.votes.values():
            if car in counts:
                counts[car] += 1
        return {"cars": self.cars, "people": len(set(self.people.values())), "votes": counts}

    async def tell_everyone(self) -> None:
        state = self.state()
        for socket, person in list(self.people.items()):
            try:
                await socket.send_json({**state, "my_vote": self.votes.get(person)})
            except (RuntimeError, WebSocketDisconnect):
                self.people.pop(socket, None)


def create_router(known_cars: set[str]) -> APIRouter:
    router = APIRouter()
    rooms: dict[str, Room] = {}

    def valid(cars: list[str]) -> list[str]:
        return [car for car in dict.fromkeys(cars) if car in known_cars]

    @router.post("/api/rooms")
    def create_room(body: CarList):
        now = time.monotonic()
        for code in [c for c, r in rooms.items()
                     if not r.people and now - r.last_used > EMPTY_ROOM_SECONDS]:
            del rooms[code]
        if len(rooms) >= MAX_ROOMS:
            raise HTTPException(503, "Too many rooms are open. Try again later.")
        code = secrets.token_urlsafe(9)
        rooms[code] = Room(valid(body.cars))
        return {"room": code}

    @router.websocket("/api/rooms/{code}/live")
    async def live(socket: WebSocket, code: str, person: str):
        await socket.accept()
        room = rooms.get(code)
        if room is None:
            await socket.close(ROOM_NOT_FOUND)
            return
        if len(room.people) >= MAX_PEOPLE:
            await socket.close(ROOM_FULL)
            return
        person = person[:64]
        room.people[socket] = person
        try:
            await room.tell_everyone()
            while True:
                text = await socket.receive_text()
                if len(text) > MAX_MESSAGE:
                    continue
                if apply(room, person, text):
                    await room.tell_everyone()
        except WebSocketDisconnect:
            pass
        finally:
            room.people.pop(socket, None)
            room.last_used = time.monotonic()
            await room.tell_everyone()

    def apply(room: Room, person: str, text: str) -> bool:
        """Applies one message. Returns False if it is not valid."""
        try:
            message = json.loads(text)
            if message["type"] == "cars":
                room.cars = valid(CarList(cars=message["cars"]).cars)
                room.votes = {p: car for p, car in room.votes.items() if car in room.cars}
            elif message["type"] == "vote" and message["car"] in room.cars:
                room.votes[person] = message["car"]
            else:
                return False
            return True
        except (ValueError, KeyError, TypeError, ValidationError):
            return False

    return router
