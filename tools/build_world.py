"""Builds data/world_evs.json from the OpenEV Data source files.

    git clone https://github.com/open-ev-data/open-ev-data-dataset
    python tools/build_world.py open-ev-data-dataset

Each car is stored in layers: model, then year, then variant. A later layer replaces
the values of an earlier one. Only the newest year of each version is kept.
"""
import json
import sys
from pathlib import Path

OUTPUT = Path(__file__).parent.parent / "data" / "world_evs.json"


def merge(base: dict, layer: dict) -> dict:
    result = dict(base)
    for key, value in layer.items():
        both = isinstance(value, dict) and isinstance(result.get(key), dict)
        result[key] = merge(result[key], value) if both else value
    return result


def read(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def get(record: dict, path: str):
    for key in path.split("."):
        if not isinstance(record, dict) or key not in record:
            return None
        record = record[key]
    return record


def layers(source: Path):
    """Yields every finished record with an id that is the same for all its years."""
    for base_file in sorted(source.glob("src/*/*/base.json")):
        base = read(base_file)
        for year_folder in sorted(p for p in base_file.parent.iterdir() if p.is_dir()):
            files = sorted(year_folder.glob("*.json"), key=lambda f: len(f.stem))
            parents: dict[str, dict] = {}
            for file in files:
                layer = read(file)
                parent = base
                if "variant" in layer:
                    names = [n for n in parents if file.stem.startswith(n + "_")]
                    if names:
                        parent = parents[max(names, key=len)]
                record = merge(parent, layer)
                record.setdefault("year", int(year_folder.name))
                if "variant" not in layer:
                    parents[file.stem] = record
                yield f"{base_file.parent.parent.name}-{file.stem}".replace("_", "-"), record


def is_hybrid(battery: float, power: float, ranges: dict[str, float]) -> bool:
    """The source mixes in plug-in hybrids without a label. They have strong motors next to
    a small battery, or a range that includes petrol."""
    return (battery < 60 and power / battery >= 5) or max(ranges.values()) / battery > 15


def simplify(car_id: str, r: dict) -> dict | None:
    ranges = {x["cycle"]: x["range_km"] for x in get(r, "range.rated") or []}
    version = get(r, "variant.name") or get(r, "trim.name") or ""
    if not ranges or get(r, "vehicle_type") not in (None, "passenger_car", "suv"):
        return None
    battery = (get(r, "battery.pack_capacity_kwh_net")
               or get(r, "battery.pack_capacity_kwh_gross"))
    power = get(r, "powertrain.system_power_kw")
    if not battery or not power or is_hybrid(battery, power, ranges):
        return None
    return {
        "id": car_id, "brand": r["make"]["name"], "model": r["model"]["name"],
        "version": version, "year": r["year"], "markets": sorted(r.get("markets", [])),
        "status": get(r, "availability.status"), "ranges": ranges,
        "battery_kwh": battery, "power_kw": power,
        "torque_nm": get(r, "powertrain.system_torque_nm"),
        "fast_charge_kw": get(r, "charging.dc.max_power_kw"),
        "zero_to_100_s": get(r, "performance.acceleration_0_100_kmh_s"),
        "top_speed_kmh": get(r, "performance.top_speed_kmh"),
        "weight_kg": get(r, "weights.curb_weight_kg"),
    }


def main(source: Path) -> None:
    newest: dict[str, dict] = {}
    for car_id, record in layers(source):
        car = simplify(car_id, record)
        if car and (car_id not in newest or car["year"] >= newest[car_id]["year"]):
            newest[car_id] = car
    cars = sorted(newest.values(), key=lambda c: (c["brand"], c["model"], c["id"]))
    OUTPUT.write_text(json.dumps(cars, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(len(cars), "cars from", len({c["brand"] for c in cars}), "brands")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
