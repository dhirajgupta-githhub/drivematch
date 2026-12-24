import { useState } from "react";
import { CAR_COLOURS, claimedEfficiency, efficiencyUnit, energyPrice, FUEL_NAMES, rupees } from "./format";
import type { Car, EnergyPrices } from "./types";

const YEARS = 8;
const PRICE_INPUTS: [keyof EnergyPrices, string][] = [
  ["petrol", "Petrol, ₹ per litre"], ["diesel", "Diesel, ₹ per litre"],
  ["cng", "CNG, ₹ per kg"], ["electric", "Electricity, ₹ per unit"],
];

interface Props {
  cars: Car[];
  energy: EnergyPrices;
  onEnergy: (energy: EnergyPrices) => void;
  kmPerMonth: number;
  onKmPerMonth: (km: number) => void;
}

interface Cost {
  car: Car;
  colour: string;
  efficiency: number;
  perKm: number;
  perYear: number;
}

/** Compares price plus fuel or electricity over time, and shows when a dearer car pays back. */
export function FuelCosts({ cars, energy, onEnergy, kmPerMonth, onKmPerMonth }: Props) {
  const [own, setOwn] = useState<Record<string, number>>({});

  const costs: Cost[] = cars.flatMap((car, i) => {
    const efficiency = own[car.id] || claimedEfficiency(car);
    if (!efficiency) return [];
    const perKm = energyPrice(car.fuel, energy) / efficiency;
    return [{ car, colour: CAR_COLOURS[i], efficiency, perKm, perYear: perKm * kmPerMonth * 12 }];
  });
  const cheapest = costs.length ? costs.reduce((a, b) => (b.car.price < a.car.price ? b : a)) : null;

  function verdict(cost: Cost): string {
    if (!cheapest || cost === cheapest) return "Lowest price to buy";
    const extra = cost.car.price - cheapest.car.price;
    const saving = cheapest.perYear - cost.perYear;
    if (extra === 0) return saving >= 0 ? "Same price, costs less to run" : "Same price, costs more to run";
    if (saving <= 0) return `Never pays back against the ${cheapest.car.model}`;
    const years = extra / saving;
    return years > 25
      ? `Takes over 25 years to pay back against the ${cheapest.car.model}`
      : `Pays back its extra ${rupees(extra)} in ${years.toFixed(1)} years`;
  }

  return (
    <section className="costs">
      <h3>Fuel and electricity costs</h3>
      <div className="inputs">
        <label>Km per month
          <input type="number" min={0} max={8000} step={100} value={kmPerMonth}
            onChange={(e) => onKmPerMonth(Math.min(8000, Math.max(0, Number(e.target.value))))} />
        </label>
        {PRICE_INPUTS.map(([key, name]) => (
          <label key={key}>{name}
            <input type="number" min={1} max={1000} value={energy[key]}
              onChange={(e) => {
                const value = Number(e.target.value);
                if (value > 0 && value <= 1000) onEnergy({ ...energy, [key]: value });
              }} />
          </label>
        ))}
      </div>

      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">Car</th><th scope="col">Efficiency</th><th scope="col">Per km</th>
              <th scope="col">Per month</th><th scope="col">Price plus {YEARS} years of fuel</th>
              <th scope="col">Worth paying more?</th>
            </tr>
          </thead>
          <tbody>
            {cars.map((car, i) => {
              const cost = costs.find((c) => c.car === car);
              return (
                <tr key={car.id}>
                  <th scope="row"><i className="dot" style={{ background: CAR_COLOURS[i] }} />
                    {car.brand} {car.model} <small>{FUEL_NAMES[car.fuel]}</small></th>
                  <td>
                    <label className="own">
                      <input type="number" min={0} step={0.1} aria-label={`Efficiency of ${car.model}`}
                        placeholder={claimedEfficiency(car)?.toFixed(1) ?? "Enter"}
                        value={own[car.id] || ""}
                        onChange={(e) => setOwn({ ...own, [car.id]: Math.max(0, Number(e.target.value)) })} />
                      {efficiencyUnit(car.fuel)}
                    </label>
                  </td>
                  {cost ? (
                    <>
                      <td>₹{cost.perKm.toFixed(2)}</td>
                      <td>{rupees(cost.perYear / 12)}</td>
                      <td>{rupees(car.price + cost.perYear * YEARS)}</td>
                      <td>{verdict(cost)}</td>
                    </>
                  ) : <td colSpan={4}><em>The maker does not publish this. Enter it to include the car.</em></td>}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {costs.length > 1 && <CostChart costs={costs} />}
      <p className="note">
        Fuel prices are starting guesses, so set your local ones. Makers' figures come from lab tests and
        are usually better than real driving. Insurance, service, tax, loans and home chargers are not included.
      </p>
    </section>
  );
}

function CostChart({ costs }: { costs: Cost[] }) {
  const [width, height, left, right, top, bottom] = [900, 360, 84, 190, 16, 40];
  const total = (cost: Cost, year: number) => cost.car.price + cost.perYear * year;
  const cheapest = Math.min(...costs.map((c) => c.car.price));
  const dearest = Math.max(...costs.map((c) => total(c, YEARS)));
  // Grid lines at round amounts, at most six of them
  const step = [0.5, 1, 2, 5, 10, 20, 50, 100, 200].map((lakh) => lakh * 1e5)
    .find((size) => (dearest - cheapest) / size <= 5) ?? 500e5;
  const low = Math.floor(cheapest / step) * step;
  const high = Math.ceil(dearest / step) * step;
  const ticks = Array.from({ length: Math.round((high - low) / step) + 1 }, (_, i) => low + i * step);
  const x = (year: number) => left + (year / YEARS) * (width - left - right);
  const y = (amount: number) => height - bottom - ((amount - low) / (high - low || 1)) * (height - top - bottom);

  // Move the labels apart where lines end close together
  const labels = costs.map((c) => ({ cost: c, y: y(total(c, YEARS)) })).sort((a, b) => a.y - b.y);
  labels.forEach((label, i) => { if (i) label.y = Math.max(label.y, labels[i - 1].y + 20); });
  const overflow = labels[labels.length - 1].y - (height - bottom);
  if (overflow > 0) labels.forEach((label) => { label.y -= overflow; });

  return (
    <figure className="chart">
      <figcaption>Price plus fuel or electricity, year by year. Where two lines cross, the dearer car has paid back.</figcaption>
      <svg viewBox={`0 0 ${width} ${height}`} role="img"
        aria-label="Line chart of total cost by year. The same figures are in the table.">
        {ticks.map((amount) => (
          <g key={amount}>
            <line x1={left} x2={width - right} y1={y(amount)} y2={y(amount)} className="grid" />
            <text x={left - 10} y={y(amount) + 5} textAnchor="end">₹{amount / 1e5} lakh</text>
          </g>
        ))}
        {Array.from({ length: YEARS / 2 + 1 }, (_, i) => i * 2).map((year) => (
          <text key={year} x={x(year)} y={height - 12} textAnchor="middle">
            {year === 0 ? "Buy" : `Year ${year}`}
          </text>
        ))}
        {labels.map(({ cost, y: labelY }) => (
          <g key={cost.car.id}>
            <line x1={x(0)} y1={y(cost.car.price)} x2={x(YEARS)} y2={y(total(cost, YEARS))}
              stroke={cost.colour} strokeWidth={3} strokeLinecap="round" />
            <text x={x(YEARS) + 12} y={labelY + 5} className="line-label" style={{ fill: cost.colour }}>
              {cost.car.model.length > 13 ? `${cost.car.model.slice(0, 12)}…` : cost.car.model}{" "}
              {FUEL_NAMES[cost.car.fuel]}
            </text>
          </g>
        ))}
      </svg>
    </figure>
  );
}
