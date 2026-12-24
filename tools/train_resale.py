"""Trains the resale model and writes data/resale_model.json.

    git clone https://github.com/Suraj4292-c/car-price-app
    pip install pandas scikit-learn
    python tools/train_resale.py car-price-app/data/used_cars_latest.csv

Each used listing is matched to today's new price of the same model, fuel and gearbox.
The model learns the share of the new price that is left, from age, distance, owners,
brand, model, fuel, gearbox and body. It is a ridge regression on the logarithm of that
share, so it can be saved as plain numbers and explained factor by factor.
"""
import json
import re
import sys
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.compose import make_column_transformer
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.linear_model import Ridge
from sklearn.model_selection import GroupKFold, KFold, cross_val_predict
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import OneHotEncoder, OrdinalEncoder

sys.path.insert(0, str(Path(__file__).parent.parent))
from app.cars import load_cars, plain  # noqa: E402

OUTPUT = Path(__file__).parent.parent / "data" / "resale_model.json"
NUMBERS = ["age", "age_squared", "km_10k", "second_owner"]
CATEGORIES = ["brand", "model", "fuel", "gearbox", "body"]

# The same car under another name in the used listings
ALIASES = {"swiftdzire": "dzire", "vitarabrezza": "brezza", "elitei20": "i20", "thar": "tharog",
           "amaze": "newamaze"}

# The name came back on a different car, so old listings say nothing about the new one
RELAUNCHED = {"renault/duster"}


def key(text: str) -> str:
    return re.sub(r"[^a-z0-9]", "", plain(text))


def training_rows(file: Path) -> pd.DataFrame:
    new = pd.DataFrame([c.to_dict() for c in load_cars()])
    new["key"] = new.brand.map(key) + "/" + new.model.map(key)
    prices = new.groupby(["key", "fuel", "gearbox"]).agg(
        new_price=("price", "median"), brand=("brand", "first"), model=("model", "first"),
        body=("body", "first")).reset_index()

    used = pd.read_csv(file)
    used["key"] = used.Brand.map(key) + "/" + used.Model.map(lambda m: ALIASES.get(key(m), key(m)))
    used = used[~used.key.isin(RELAUNCHED)].copy()
    used["fuel"] = used.Fuel_Type.str.lower()
    used["gearbox"] = used.Transmission.str.lower()
    rows = used.merge(prices, on=["key", "fuel", "gearbox"])
    rows["model"] = rows.brand + " " + rows.model
    rows["age"] = rows.Listing_Year - rows.Year
    rows["age_squared"] = rows.age ** 2
    rows["km_10k"] = rows.Kms_Driven / 10_000
    rows["second_owner"] = (rows.Owner > 0).astype(int)
    rows["share"] = rows.Selling_Price * 100_000 / rows.new_price
    # A share outside these limits is a typing mistake or a wrong match
    return rows[rows.age.between(1, 12) & (rows.km_10k <= 25) & rows.share.between(0.05, 1.1)]


def linear():
    return make_pipeline(make_column_transformer(
        ("passthrough", NUMBERS),
        (OneHotEncoder(handle_unknown="ignore"), CATEGORIES)), Ridge(alpha=5))


def boosted():
    return make_pipeline(make_column_transformer(
        ("passthrough", NUMBERS),
        (OrdinalEncoder(handle_unknown="use_encoded_value", unknown_value=-1), CATEGORIES)),
        HistGradientBoostingRegressor(random_state=0))


def report(name: str, actual: pd.Series, predicted: np.ndarray) -> dict:
    points = float((actual - predicted).abs().mean() * 100)
    percent = float(((actual - predicted).abs() / actual).mean() * 100)
    print(f"{name:42} off by {points:.1f} points of the new price, {percent:.1f}% of the used price")
    return {"points": round(points, 1), "percent": round(percent, 1)}


def main(file: Path) -> None:
    rows = training_rows(file)
    x, y = rows[NUMBERS + CATEGORIES], np.log(rows.share)
    print(len(rows), "listings,", rows.model.nunique(), "models", rows.fuel.value_counts().to_dict())

    random = KFold(5, shuffle=True, random_state=0)
    by_age = rows.groupby("age").share.transform("median").to_numpy()
    baseline = report("Median for that age", rows.share, by_age)
    result = np.exp(cross_val_predict(linear(), x, y, cv=random))
    seen = report("Ridge, 5-fold", rows.share, result)
    unseen = report("Ridge, models it never saw", rows.share,
                    np.exp(cross_val_predict(linear(), x, y, cv=GroupKFold(5), groups=rows.model)))
    report("Gradient boosting, 5-fold", rows.share, np.exp(cross_val_predict(boosted(), x, y, cv=random)))
    for fuel in rows.fuel.unique():
        part = (rows.fuel == fuel).to_numpy()
        report(f"  Ridge, {fuel} ({part.sum()})", rows.share[part], result[part])

    fitted = linear().fit(x, y)
    names = [n.split("__", 1)[1] for n in fitted[0].get_feature_names_out()]
    weights = dict(zip(names, fitted[1].coef_.round(5).tolist()))
    errors = y - np.log(result)
    OUTPUT.write_text(json.dumps({
        "intercept": round(float(fitted[1].intercept_), 5),
        "weights": weights,
        # 8 in 10 real prices fell between these two factors of the prediction
        "low": round(float(np.exp(errors.quantile(0.1))), 3),
        "high": round(float(np.exp(errors.quantile(0.9))), 3),
        "listings": len(rows),
        "listings_per_model": rows.model.value_counts().to_dict(),
        "listings_per_fuel": rows.fuel.value_counts().to_dict(),
        "error": {"baseline": baseline, "seen_models": seen, "new_models": unseen},
    }, ensure_ascii=False, indent=1), encoding="utf-8")
    print({k: v for k, v in weights.items() if k in NUMBERS or not k.startswith("model")})


if __name__ == "__main__":
    main(Path(sys.argv[1]))
