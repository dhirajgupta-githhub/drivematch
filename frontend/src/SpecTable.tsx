import { claimedEfficiency, efficiencyUnit, FUEL_NAMES, rupees } from "./format";
import type { Car } from "./types";

interface Row {
  name: string;
  value: (car: Car) => number | string | null;
  show?: (value: number) => string;
  best?: "high" | "low";
}

const mm = (v: number) => `${v.toLocaleString("en-IN")} mm`;
const ROWS: Row[] = [
  { name: "Ex-showroom price", value: (c) => c.price, show: rupees, best: "low" },
  { name: "Fuel", value: (c) => FUEL_NAMES[c.fuel] },
  { name: "Gearbox", value: (c) => (c.gearbox === "manual" ? "Manual" : "Automatic") },
  { name: "Power", value: (c) => c.power_ps, show: (v) => `${Math.round(v)} PS`, best: "high" },
  { name: "Torque", value: (c) => c.torque_nm, show: (v) => `${Math.round(v)} Nm`, best: "high" },
  { name: "Engine", value: (c) => (c.fuel === "electric" ? "None" : c.engine_cc), show: (v) => `${Math.round(v)} cc` },
  { name: "Battery", value: (c) => (c.fuel === "electric" ? c.battery_kwh : "None"), show: (v) => `${v} kWh` },
  { name: "Claimed range", value: (c) => (c.fuel === "electric" ? c.range_km : "Not electric"), show: (v) => `${v} km`, best: "high" },
  { name: "Seats", value: (c) => c.seats, best: "high" },
  { name: "Boot", value: (c) => c.boot_litres, show: (v) => `${v} litres`, best: "high" },
  { name: "Length", value: (c) => c.length_mm, show: mm },
  { name: "Width", value: (c) => c.width_mm, show: mm },
  { name: "Wheelbase", value: (c) => c.wheelbase_mm, show: mm, best: "high" },
];

export function SpecTable({ cars }: { cars: Car[] }) {
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th scope="col">Specification</th>
            {cars.map((car) => <th scope="col" key={car.id}>{car.brand} {car.model}</th>)}
          </tr>
        </thead>
        <tbody>
          {ROWS.map((row) => {
            const values = cars.map(row.value);
            if (values.every((v) => v === null || v === "None" || v === "Not electric")) return null;
            const numbers = values.filter((v): v is number => typeof v === "number");
            const best = row.best && new Set(numbers).size > 1
              ? Math[row.best === "high" ? "max" : "min"](...numbers) : null;
            return (
              <tr key={row.name}>
                <th scope="row">{row.name}</th>
                {values.map((value, i) => (
                  <td key={cars[i].id} className={value !== null && value === best ? "best" : undefined}>
                    {value === null ? <em>Not published</em>
                      : typeof value === "number" && row.show ? row.show(value) : value}
                    {value !== null && value === best && <small>Best</small>}
                  </td>
                ))}
              </tr>
            );
          })}
          <tr>
            <th scope="row">Claimed efficiency</th>
            {cars.map((car) => {
              const value = claimedEfficiency(car);
              return (
                <td key={car.id}>
                  {value === null ? <em>Not published</em> : `${value.toFixed(1)} ${efficiencyUnit(car.fuel)}`}
                </td>
              );
            })}
          </tr>
          <tr>
            <th scope="row">Source</th>
            {cars.map((car) => (
              <td key={car.id}><a href={car.maker_page} target="_blank" rel="noreferrer">Maker's page</a></td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}
