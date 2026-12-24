import { FACTOR_NAMES, FUEL_NAMES, MAX_COMPARE, rupees } from "./format";
import type { Car, Factor, Recommendation } from "./types";

interface Props {
  data: Recommendation;
  selected: Car[];
  onToggle: (car: Car) => void;
}

export function Results({ data, selected, onToggle }: Props) {
  if (data.results.length === 0) {
    return <p className="empty">No car matches all of this. Raise the budget or remove a filter.</p>;
  }
  return (
    <ol className="results">
      {data.results.map(({ car, score, factors, other_variants }) => {
        const chosen = selected.some((c) => c.id === car.id);
        return (
          <li key={car.id}>
            <div className="result-main">
              <div>
                <h3>{car.brand} {car.model}</h3>
                <p className="variant">{car.variant}</p>
              </div>
              <div className="score">
                <strong>{Math.round(score)}</strong>
                <span>match</span>
              </div>
            </div>
            <p className="facts">
              <strong>{rupees(car.price)}</strong>
              <span>{FUEL_NAMES[car.fuel]}</span>
              <span>{car.gearbox === "manual" ? "Manual" : "Automatic"}</span>
              {car.seats && <span>{car.seats} seats</span>}
              {other_variants > 0 && <span>{other_variants} more variants match</span>}
            </p>
            <dl className="factors">
              {(Object.keys(FACTOR_NAMES) as Factor[]).map((factor) => (
                <div key={factor}>
                  <dt>{FACTOR_NAMES[factor]}</dt>
                  <dd>
                    {factors[factor] === null ? <em>not published</em> : (
                      <>
                        <span className="bar"><i style={{ width: `${factors[factor]}%` }} /></span>
                        {factors[factor]}
                      </>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
            <button aria-pressed={chosen} disabled={!chosen && selected.length >= MAX_COMPARE}
              onClick={() => onToggle(car)}>
              {chosen ? "Remove from comparison" : "Add to comparison"}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
