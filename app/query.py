"""Turns a sentence like "safe 7 seater diesel SUV under 20 lakh" into filters."""
import re

UNITS = {"lakh": 100_000, "lac": 100_000, "l": 100_000, "crore": 10_000_000, "cr": 10_000_000}
MONEY = r"(?:₹|rs\.?)?\s*(\d+(?:\.\d+)?)\s*(lakhs?|lacs?|crores?|cr|l)?\b"

FUELS = {"petrol": "petrol", "diesel": "diesel", "cng": "cng", "hybrid": "hybrid",
         "electric": "electric", "ev": "electric"}
BODIES = {"suv": "SUV", "sedan": "Sedan", "hatchback": "Hatchback", "hatch": "Hatchback",
          "muv": "MUV", "mpv": "MUV", "sports car": "Sports", "convertible": "Sports"}
PRIORITIES = {
    "safety": ["safe", "safest", "safety"],
    "performance": ["fast", "fastest", "powerful", "performance", "sporty", "quick"],
    "space": ["spacious", "space", "big", "roomy", "boot", "luggage"],
    "running_cost": ["mileage", "efficient", "economical", "running cost"],
    "price": ["cheap", "cheapest", "affordable", "value"],
}


def has(text: str, phrase: str) -> bool:
    return re.search(rf"\b{re.escape(phrase)}s?\b", text) is not None


def rupees(number: str, unit: str | None, fallback: str | None = None) -> int:
    unit = (unit or fallback or "lakh").rstrip("s")
    return round(float(number) * UNITS[unit])


def parse(sentence: str) -> dict:
    text = sentence.lower().replace(",", "")
    found: dict = {}

    between = re.search(rf"(?:between\s+)?{MONEY}\s*(?:to|and|-)\s*{MONEY}", text)
    if between and (between[2] or between[4]):
        found["min_price"] = rupees(between[1], between[2], between[4])
        found["max_price"] = rupees(between[3], between[4])
    else:
        if top := re.search(rf"(?:under|below|within|upto|up to|less than|max|budget(?: of)?)\s*{MONEY}", text):
            found["max_price"] = rupees(top[1], top[2])
        if bottom := re.search(rf"(?:above|over|more than|from|min)\s*{MONEY}", text):
            found["min_price"] = rupees(bottom[1], bottom[2])

    if seats := re.search(r"\b([2-9])[\s-]*(?:seat(?:er|s)?|people|persons?)\b", text):
        found["min_seats"] = int(seats[1])
    elif has(text, "family of") and (size := re.search(r"family of (\d)", text)):
        found["min_seats"] = int(size[1])

    if fuels := sorted({fuel for word, fuel in FUELS.items() if has(text, word)}):
        found["fuels"] = fuels
    if bodies := sorted({body for word, body in BODIES.items() if has(text, word)}):
        found["bodies"] = bodies
    if has(text, "automatic") != has(text, "manual"):
        found["gearbox"] = "automatic" if has(text, "automatic") else "manual"

    if wanted := [f for f, words in PRIORITIES.items() if any(has(text, w) for w in words)]:
        found["priorities"] = wanted
    return found
