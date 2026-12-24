import { CAR_COLOURS } from "./format";
import type { Car } from "./types";

const PARTS = [
  { name: "Adult protection", max: 32, value: (car: Car) => car.ncap_adult },
  { name: "Child protection", max: 49, value: (car: Car) => car.ncap_child },
];

/** Bharat NCAP crash results and airbags, car by car. */
export function Safety({ cars }: { cars: Car[] }) {
  return (
    <section>
      <h3>Safety</h3>
      <ul className="safety">
        {cars.map((car, i) => (
          <li key={car.id}>
            <strong><i className="dot" style={{ background: CAR_COLOURS[i] }} />{car.brand} {car.model}</strong>
            {car.ncap_stars ? (
              <p className="stars">
                <span role="img" aria-label={`${car.ncap_stars} of 5 stars`}>
                  {"★".repeat(car.ncap_stars)}<em>{"★".repeat(5 - car.ncap_stars)}</em>
                </span>
                {car.ncap_year && <small>Tested {car.ncap_year}</small>}
              </p>
            ) : <p className="stars"><em>No crash test result</em></p>}
            {PARTS.map((part) => {
              const points = part.value(car);
              return points !== null && (
                <div className="part" key={part.name}>
                  <span>{part.name}</span><span>{points} of {part.max}</span>
                  <span className="bar"><i style={{ width: `${(points / part.max) * 100}%`, background: CAR_COLOURS[i] }} /></span>
                </div>
              );
            })}
            <p>{car.airbags === null ? <em>Airbags not published</em> : `${car.airbags} airbags`}</p>
          </li>
        ))}
      </ul>
      <p className="note">
        Stars and points come from Bharat NCAP crash tests. No result means the car was not tested or we could not
        find one. It does not mean the car is unsafe. Airbags can differ by variant, so check yours with the dealer.
      </p>
    </section>
  );
}
