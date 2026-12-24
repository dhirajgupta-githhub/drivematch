import { useEffect, useState, type ReactNode } from "react";
import { findCars } from "./api";
import { CAR_COLOURS, FUEL_NAMES, MAX_COMPARE, rupees } from "./format";
import { FuelCosts } from "./FuelCosts";
import { ResaleValues } from "./ResaleValues";
import { Safety } from "./Safety";
import { ScaleDrawing } from "./ScaleDrawing";
import { SpecTable } from "./SpecTable";
import type { Car, EnergyPrices, RoomState } from "./types";

interface Props {
  cars: Car[];
  energy: EnergyPrices;
  onEnergy: (energy: EnergyPrices) => void;
  onAdd: (car: Car) => void;
  onRemove: (car: Car) => void;
  onBestByFuel: () => void;
  /** Set only in a live room */
  votes: RoomState | null;
  onVote: (car: Car) => void;
  roomBar: ReactNode;
}

export function Compare({ cars, energy, onEnergy, onAdd, onRemove, onBestByFuel, votes, onVote, roomBar }: Props) {
  const [kmPerMonth, setKmPerMonth] = useState(1000);
  return (
    <section className="compare" id="compare" tabIndex={-1}>
      <div className="heading-row">
        <h2>Compare</h2>
        <button className="primary" onClick={onBestByFuel}>Compare the best of each fuel</button>
      </div>
      <p className="lead">
        Put up to {MAX_COMPARE} cars side by side. The fuel button picks the best petrol, diesel, CNG,
        hybrid and electric car for your needs.
      </p>
      {roomBar}
      {cars.length < MAX_COMPARE && <AddCar onAdd={onAdd} chosen={cars} />}
      {cars.length > 0 && (
        <>
          <ul className="chosen">
            {cars.map((car, i) => (
              <li key={car.id} style={{ borderColor: CAR_COLOURS[i] }}>
                <div>
                  <strong>{car.brand} {car.model}</strong>
                  <span>{car.variant}</span>
                  <span>{FUEL_NAMES[car.fuel]}, {rupees(car.price)}</span>
                </div>
                <div className="chosen-actions">
                  {votes && (
                    <button aria-pressed={votes.my_vote === car.id} onClick={() => onVote(car)}>
                      {votes.my_vote === car.id ? "Your vote" : "Vote"} ({votes.votes[car.id] ?? 0})
                    </button>
                  )}
                  <button aria-label={`Remove ${car.brand} ${car.model}`} onClick={() => onRemove(car)}>Remove</button>
                </div>
              </li>
            ))}
          </ul>
          <ScaleDrawing cars={cars} />
          <Safety cars={cars} />
          <FuelCosts cars={cars} energy={energy} onEnergy={onEnergy}
            kmPerMonth={kmPerMonth} onKmPerMonth={setKmPerMonth} />
          <ResaleValues cars={cars} kmPerMonth={kmPerMonth} />
          <h3>Specifications</h3>
          <SpecTable cars={cars} />
        </>
      )}
    </section>
  );
}

function AddCar({ onAdd, chosen }: { onAdd: (car: Car) => void; chosen: Car[] }) {
  const [text, setText] = useState("");
  const [found, setFound] = useState<Car[] | null>(null);

  useEffect(() => {
    if (text.trim().length < 2) { setFound(null); return; }
    let current = true;
    const timer = setTimeout(() => {
      findCars(text.trim()).then((cars) => { if (current) setFound(cars); })
        .catch(() => { if (current) setFound([]); });
    }, 200);
    return () => { current = false; clearTimeout(timer); };
  }, [text]);

  const shown = found?.filter((car) => !chosen.some((c) => c.id === car.id));
  return (
    <div className="add-car">
      <label htmlFor="add-car">Add a car by name</label>
      <input id="add-car" value={text} maxLength={80} autoComplete="off" placeholder="Tata Nexon electric"
        onChange={(e) => setText(e.target.value)} />
      {shown && (
        <ul>
          {shown.length === 0 && <li>No other car found with that name.</li>}
          {shown.map((car) => (
            <li key={car.id}>
              <button onClick={() => { onAdd(car); setText(""); }}>
                {car.brand} {car.model} {car.variant}
                <span>{FUEL_NAMES[car.fuel]}, {rupees(car.price)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
