"""Loads and cleans the car data."""
import csv
import re
import unicodedata
from dataclasses import asdict, dataclass
from pathlib import Path

DATA_FILE = Path(__file__).parent.parent / "data" / "cars.csv"
CRASH_FILE = DATA_FILE.parent / "crash_tests.csv"

BODIES = {"Compact SUV": "SUV", "Coupé SUV": "SUV", "MUV / 7-seater": "MUV",
          "Coupé": "Sports", "Convertible": "Sports"}
MAX_COMPARE = 5
MAX_SEATS = 9  # leaves out minibuses

# No car here honestly claims more than this. The source pairs some small batteries with
# the range of a bigger one, so a higher figure is treated as unknown.
MAX_KM_PER_KWH = 14


@dataclass(frozen=True)
class Car:
    id: str
    brand: str
    model: str
    variant: str
    body: str
    fuel: str
    gearbox: str
    price: int
    price_region: str
    engine_cc: float | None
    power_ps: float | None
    torque_nm: float | None
    mileage_kmpl: float | None
    mileage_km_per_kg: float | None
    battery_kwh: float | None
    range_km: float | None
    seats: int | None
    length_mm: float | None
    width_mm: float | None
    height_mm: float | None
    wheelbase_mm: float | None
    boot_litres: float | None
    airbags: int | None
    ncap_stars: int | None
    ncap_adult: float | None  # points out of 32
    ncap_child: float | None  # points out of 49
    ncap_year: int | None
    maker_page: str

    def to_dict(self) -> dict:
        return asdict(self)


def plain(text: str) -> str:
    """Lower case without accents, so "skoda" finds "Škoda"."""
    letters = unicodedata.normalize("NFKD", text)
    return "".join(c for c in letters if not unicodedata.combining(c)).lower()


def slug(*parts: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", plain(" ".join(parts))).strip("-")


def load_crash_tests() -> dict[tuple[str, str], dict]:
    """Bharat NCAP results by (brand, model)."""
    with open(CRASH_FILE, encoding="utf-8", newline="") as file:
        return {(r["brand"], r["model"]): r for r in csv.DictReader(file)}


def load_cars(path: Path = DATA_FILE) -> list[Car]:
    """Keep only rows that can be compared: they need a price, body, fuel and gearbox."""
    cars: list[Car] = []
    used_ids: dict[str, int] = {}
    crash_tests = load_crash_tests()
    with open(path, encoding="utf-8-sig", newline="") as file:
        for row in csv.DictReader(file):
            if not (row["ex_showroom_price_inr"] and row["body"] and row["fuel"]
                    and row["transmission"]):
                continue

            def number(column: str) -> float | None:
                return float(row[column]) if row[column] else None

            def whole(column: str) -> int | None:
                return round(float(row[column])) if row[column] else None

            seats = whole("seats")
            if seats and seats > MAX_SEATS:
                continue

            fuel = "petrol" if row["fuel"] == "flex" else row["fuel"]
            name = f"{row['model']} {row['variant']}".lower()
            if fuel == "petrol" and (row["transmission"] == "ecvt" or "strong hybrid" in name):
                fuel = "hybrid"  # some strong hybrids are listed as petrol

            test = crash_tests.get((row["brand"], row["model"]))
            battery, car_range = number("battery_kwh"), number("claimed_range_km")
            if battery and car_range and car_range / battery > MAX_KM_PER_KWH:
                car_range = None

            car_id = slug(row["brand"], row["model"], row["variant"], fuel,
                          row["transmission"])
            used_ids[car_id] = used_ids.get(car_id, 0) + 1
            if used_ids[car_id] > 1:
                car_id = f"{car_id}-{used_ids[car_id]}"

            cars.append(Car(
                id=car_id,
                brand=row["brand"], model=row["model"], variant=row["variant"],
                body=BODIES.get(row["body"], row["body"]),
                fuel=fuel,
                gearbox="manual" if row["transmission"] in ("manual", "imt") else "automatic",
                price=round(float(row["ex_showroom_price_inr"])),
                price_region=row["price_region"],
                engine_cc=number("engine_cc"), power_ps=number("power_ps"),
                torque_nm=number("torque_nm"), mileage_kmpl=number("mileage_kmpl"),
                mileage_km_per_kg=number("mileage_km_per_kg"),
                battery_kwh=battery, range_km=car_range,
                seats=seats, length_mm=number("length_mm"), width_mm=number("width_mm"),
                height_mm=number("height_mm"), wheelbase_mm=number("wheelbase_mm"),
                boot_litres=number("boot_litres"), airbags=whole("airbags"),
                ncap_stars=int(test["stars"]) if test else whole("bharat_ncap_stars"),
                ncap_adult=float(test["adult_points"]) if test else None,
                ncap_child=float(test["child_points"]) if test else None,
                ncap_year=int(test["tested"]) if test else None,
                maker_page=row["maker_page"],
            ))
    return cars
