import { useEffect, useMemo, useState } from "react";
import { getWorldEvs } from "./api";
import { CAR_COLOURS } from "./format";
import { Race } from "./Race";
import type { WorldEv } from "./types";

type Cycle = "wltp" | "epa" | "cltc";
type Sort = "range" | "quick" | "charge" | "efficiency";

const MAX_RACE = 4;
const PAGE = 12;
const CYCLES: Record<Cycle, string> = {
  wltp: "WLTP (Europe)", epa: "EPA (United States)", cltc: "CLTC (China)",
};
const SORTS: Record<Sort, string> = {
  range: "Longest range", quick: "Quickest", charge: "Fastest charging", efficiency: "Most efficient",
};
const START = ["rimac-nevera", "tesla-model-3-performance", "byd-seal", "dacia-spring"];
const countries = new Intl.DisplayNames(["en"], { type: "region" });

/** "Tesla Model 3 Performance", without repeating names or adding labels like "Base". */
export function evName(car: WorldEv): string {
  const name = `${car.brand} ${car.model}`;
  const plain = ["base", "standard", ""].includes(car.version.toLowerCase());
  return plain || name.toLowerCase().includes(car.version.toLowerCase()) ? name : `${name} ${car.version}`;
}

export function World() {
  const [cars, setCars] = useState<WorldEv[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [cycle, setCycle] = useState<Cycle>("wltp");
  const [brand, setBrand] = useState("");
  const [country, setCountry] = useState("");
  const [sort, setSort] = useState<Sort>("range");
  const [shown, setShown] = useState(PAGE);
  const [racing, setRacing] = useState<WorldEv[]>([]);

  useEffect(() => {
    getWorldEvs().then((all) => {
      setCars(all);
      setRacing(START.flatMap((id) => all.find((c) => c.id === id && c.zero_to_100_s) ?? []));
    }).catch(() => setFailed(true));
  }, []);

  const brands = useMemo(() => [...new Set(cars?.map((c) => c.brand))].sort(), [cars]);
  const markets = useMemo(() => [...new Set(cars?.flatMap((c) => c.markets))]
    .map((code) => ({ code, name: countries.of(code) ?? code }))
    .sort((a, b) => a.name.localeCompare(b.name)), [cars]);

  const list = useMemo(() => {
    const value: Record<Sort, (c: WorldEv) => number> = {
      range: (c) => c.ranges[cycle]!,
      quick: (c) => (c.zero_to_100_s ? -c.zero_to_100_s : -Infinity),
      charge: (c) => c.fast_charge_kw ?? -Infinity,
      efficiency: (c) => c.ranges[cycle]! / c.battery_kwh,
    };
    return (cars ?? [])
      .filter((c) => c.ranges[cycle] && (!brand || c.brand === brand) && (!country || c.markets.includes(country)))
      .sort((a, b) => value[sort](b) - value[sort](a) || a.id.localeCompare(b.id));
  }, [cars, cycle, brand, country, sort]);

  const toggle = (car: WorldEv) => setRacing((now) =>
    now.some((c) => c.id === car.id) ? now.filter((c) => c.id !== car.id)
      : now.length < MAX_RACE ? [...now, car] : now);

  if (failed) return null;
  return (
    <section className="world" id="world">
      <h2>Electric cars of the world</h2>
      <p className="lead">
        {cars ? `${cars.length} electric cars from ${brands.length} brands. ` : "Loading. "}
        Pick up to {MAX_RACE} and race them to 100 km/h.
      </p>

      <Race cars={racing} onRemove={toggle} />

      <div className="inputs">
        <label>Range test
          <select value={cycle} onChange={(e) => { setCycle(e.target.value as Cycle); setShown(PAGE); }}>
            {Object.entries(CYCLES).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
          </select>
        </label>
        <label>Sold in
          <select value={country} onChange={(e) => { setCountry(e.target.value); setShown(PAGE); }}>
            <option value="">Any country</option>
            {markets.map((m) => <option key={m.code} value={m.code}>{m.name}</option>)}
          </select>
        </label>
        <label>Brand
          <select value={brand} onChange={(e) => { setBrand(e.target.value); setShown(PAGE); }}>
            <option value="">All brands</option>
            {brands.map((b) => <option key={b}>{b}</option>)}
          </select>
        </label>
        <label>Sort by
          <select value={sort} onChange={(e) => { setSort(e.target.value as Sort); setShown(PAGE); }}>
            {Object.entries(SORTS).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
          </select>
        </label>
      </div>
      <p className="note">
        The three tests give different results for the same car, so only cars with the same test are ranked together.
      </p>

      {cars && list.length === 0 && <p className="empty">No car matches this. Try another range test or country.</p>}
      {list.length > 0 && (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">Car</th><th scope="col">Range</th><th scope="col">0 to 100 km/h</th>
                <th scope="col">Power</th><th scope="col">Fast charging</th><th scope="col">Battery</th>
                <th scope="col">Race</th>
              </tr>
            </thead>
            <tbody>
              {list.slice(0, shown).map((car) => {
                const lane = racing.findIndex((c) => c.id === car.id);
                return (
                  <tr key={car.id}>
                    <th scope="row">{evName(car)}</th>
                    <td>{car.ranges[cycle]} km</td>
                    <td>{car.zero_to_100_s ? `${car.zero_to_100_s} s` : <em>Unknown</em>}</td>
                    <td>{Math.round(car.power_kw * 1.35962).toLocaleString("en-IN")} PS</td>
                    <td>{car.fast_charge_kw ? `${car.fast_charge_kw} kW` : <em>Unknown</em>}</td>
                    <td>{car.battery_kwh} kWh</td>
                    <td>
                      {car.zero_to_100_s && (
                        <button aria-pressed={lane >= 0} disabled={lane < 0 && racing.length >= MAX_RACE}
                          aria-label={`${lane >= 0 ? "Remove" : "Add"} ${evName(car)}`}
                          style={lane >= 0 ? { borderColor: CAR_COLOURS[lane], background: CAR_COLOURS[lane] } : undefined}
                          onClick={() => toggle(car)}>
                          {lane >= 0 ? "In race" : "Add"}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {list.length > shown && (
        <button className="more" onClick={() => setShown(shown + PAGE)}>Show more of {list.length} cars</button>
      )}
    </section>
  );
}
