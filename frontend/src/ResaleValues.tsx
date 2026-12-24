import { useEffect, useState } from "react";
import { getResale } from "./api";
import { CAR_COLOURS, rupees } from "./format";
import type { Car, Resale } from "./types";

const BASIS: Record<Resale["basis"], string> = {
  model: "", brand: "Rough: based on the brand's other cars", similar: "Very rough: few similar cars in the data",
};

/** Resale values from the machine learning model on the server. */
export function ResaleValues({ cars, kmPerMonth }: { cars: Car[]; kmPerMonth: number }) {
  const [years, setYears] = useState(5);
  const [found, setFound] = useState<Record<string, Resale>>({});
  const ids = cars.map((c) => c.id).join();

  useEffect(() => {
    let current = true;
    const timer = setTimeout(() => {
      Promise.all(ids.split(",").map(async (id) => [id, await getResale(id, kmPerMonth * 12)] as const))
        .then((all) => { if (current) setFound(Object.fromEntries(all)); })
        .catch(() => { if (current) setFound({}); });
    }, 200);
    return () => { current = false; clearTimeout(timer); };
  }, [ids, kmPerMonth]);

  return (
    <section>
      <h3>Predicted resale value</h3>
      <label className="slider years">
        <span>Sell after</span><output>{years} {years === 1 ? "year" : "years"}</output>
        <input type="range" min={1} max={10} value={years} onChange={(e) => setYears(Number(e.target.value))} />
      </label>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">Car</th><th scope="col">Predicted value</th><th scope="col">Likely between</th>
              <th scope="col">Keeps</th><th scope="col">You lose</th><th scope="col">Based on</th>
            </tr>
          </thead>
          <tbody>
            {cars.map((car, i) => {
              const resale = found[car.id];
              const at = resale?.years[years - 1];
              return (
                <tr key={car.id}>
                  <th scope="row"><i className="dot" style={{ background: CAR_COLOURS[i] }} />{car.brand} {car.model}</th>
                  {resale && at ? (
                    <>
                      <td><strong>{rupees(at.value)}</strong></td>
                      <td>{rupees(at.low)} and {rupees(at.high)}</td>
                      <td>{Math.round((at.value / car.price) * 100)}%</td>
                      <td>{rupees(car.price - at.value)}</td>
                      <td>{BASIS[resale.basis] || `${resale.listings.toLocaleString("en-IN")} used listings`}</td>
                    </>
                  ) : <td colSpan={5}><em>Not available right now</em></td>}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="note">
        A machine learning estimate from used car listings of 2025 and 2026, for one owner and your km per month.
        Asking prices are often higher than the final sale. Values are in today's money. Used electric cars are
        still few, so trust those less.
      </p>
    </section>
  );
}
