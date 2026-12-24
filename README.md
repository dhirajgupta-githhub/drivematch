# DriveMatch

Find and compare new cars in India. Describe the car you need in plain words, see ranked matches, and compare petrol, diesel, CNG, hybrid and electric cars side by side.

**Live demo:** https://drivematch-z9bu.onrender.com

The demo runs on a free server, so the first load can take about a minute.

## Features

- **Search in plain words:** "safe 7 seater diesel SUV under 20 lakh" becomes filters and priorities
- **Explained scores:** price, safety, performance, space and running cost, weighted by what matters to you
- **Fuel and EV comparison:** one click picks the best car for each fuel, then shows cost per km and when a dearer car pays back
- **Resale prediction:** a machine learning model estimates what each car will sell for in 1 to 10 years
- **Live rooms:** people with the same link see one shared comparison and vote together, over WebSockets
- **Electric cars of the world:** 439 EVs from 61 brands, filtered by country, with a real-time race to 100 km/h
- **Safety comparison:** crash test points for adults and children, stars and airbags, side by side
- **True-scale drawing:** cars drawn over each other from their real length, height and wheelbase
- **Side-by-side specifications** for up to five cars, with a link you can share

## How scoring works

- Price, performance, space and running cost show where a car stands among the cars that match your filters.
- Safety gives up to 36 points for the adult crash test result, 24 for the child result and 40 for six airbags. A car that was not tested gets at most 60.
- When a maker does not publish a figure, that factor counts as 40 out of 100, so missing data never helps a car.
- The search uses rules (regular expressions), not an AI model.

## How the resale model works

A ridge regression predicts the share of today's new price that is left, from age, distance, owners, brand, model, fuel, gearbox and body. It was trained on 17,419 used car listings from 2025 and 2026, matched to today's new prices.

| Method | Average error, as a share of the used price |
| --- | --- |
| Guess the median for that age | 15.7% |
| Ridge regression | 12.7% |
| Ridge regression, on car models it never saw | 15.0% |
| Gradient boosting | 12.2% |

Errors are from 5-fold cross-validation. Gradient boosting was slightly better, but ridge regression is saved as plain numbers, needs no machine learning library on the server and can be explained.

Limits: listings show asking prices, not final sales. Only 151 are electric and none are hybrid. The first year or two are the least reliable. The listings came from [car-price-app](https://github.com/Suraj4292-c/car-price-app), which merges public Kaggle datasets. They are not included here, only the trained model.

## Data

Worldwide electric cars (`data/world_evs.json`) come from [OpenEV Data](https://github.com/open-ev-data/open-ev-data-dataset), under the [CDLA Permissive 2.0 licence](data/world_evs_LICENCE.md), as of December 2025. Plug-in hybrids are filtered out. Range is ranked within one test (WLTP, EPA or CLTC), because the tests give different results.

Indian cars (`data/cars.csv`) come from [CarUnbox](https://carunbox.com), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), as of 30 November 2026.

Crash test points (`data/crash_tests.csv`) are Bharat NCAP results collected from [Autocar India](https://www.autocarindia.com/auto-features/every-car-suv-tested-by-bharat-ncap-so-far-431936), [Autocar Professional](https://www.autocarpro.in/feature/complete-list-of-cars-and-suvs-tested-by-bharat-ncap-127324) and [Spinny](https://www.spinny.com/blog/every-car-tested-by-bharat-ncap-so-far/), as of December 2026. A result is used for every variant of the model.

When loading the car data, the app:

- keeps the variants that have a price, body type, fuel and gearbox
- leaves out minibuses
- removes EV ranges that are impossible for the battery size
- corrects strong hybrids that are listed as petrol

Limits: many makers do not publish mileage, so some cars have no running cost until you type one in. Mileage and range are the makers' claims, and makers do not all measure them the same way.

## Built with

- **Backend:** Python, FastAPI, WebSockets, pytest
- **Machine learning:** pandas, scikit-learn
- **Frontend:** React, TypeScript, Vite. The charts and drawings are plain SVG.

| Path | What it does |
| --- | --- |
| `app/cars.py` | Loads and cleans the data |
| `app/query.py` | Turns a sentence into filters |
| `app/scoring.py` | Scores and ranks cars |
| `app/resale.py` | Predicts resale values |
| `app/rooms.py` | Live rooms |
| `app/main.py` | The API |
| `tools/train_resale.py` | Trains and tests the resale model |
| `tools/build_world.py` | Builds the worldwide EV data |
| `frontend/src` | The React app |
| `static` | The built React app, served by FastAPI |

## Run it on Windows

```
git clone https://github.com/dhirajgupta-githhub/drivematch.git
cd drivematch
python -m venv venv
venv\Scripts\activate
pip install -r requirements-dev.txt
python -m uvicorn app.main:app
```

Then open http://127.0.0.1:8000. The API documentation is at http://127.0.0.1:8000/docs.

Run the tests with `python -m pytest`.

To change the frontend, install Node.js, then run `npm install` and `npm run build` in the `frontend` folder.
