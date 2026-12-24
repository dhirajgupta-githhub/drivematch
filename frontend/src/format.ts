import type { Car, EnergyPrices, Factor, Fuel } from "./types";

export const MAX_COMPARE = 5;
export const CAR_COLOURS = ["#c8102e", "#17191c", "#2563b8", "#6d737c", "#96620f"];

export const FUEL_NAMES: Record<Fuel, string> = {
  petrol: "Petrol", diesel: "Diesel", cng: "CNG", hybrid: "Hybrid", electric: "Electric",
};

export const FACTOR_NAMES: Record<Factor, string> = {
  price: "Low price", safety: "Safety", performance: "Performance", space: "Space",
  running_cost: "Low running cost",
};

export function rupees(amount: number): string {
  const size = Math.abs(amount);
  if (size >= 1e7) return `₹${(amount / 1e7).toFixed(2)} crore`;
  if (size >= 1e5) return `₹${(amount / 1e5).toFixed(2)} lakh`;
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

/** What "efficiency" means for each fuel. */
export function efficiencyUnit(fuel: Fuel): string {
  if (fuel === "electric") return "km per unit";
  return fuel === "cng" ? "km per kg" : "km per litre";
}

/** The maker's claimed efficiency, or null when it is not published. */
export function claimedEfficiency(car: Car): number | null {
  if (car.fuel === "electric") {
    return car.battery_kwh && car.range_km ? car.range_km / car.battery_kwh : null;
  }
  return car.fuel === "cng" ? car.mileage_km_per_kg : car.mileage_kmpl;
}

export function energyPrice(fuel: Fuel, prices: EnergyPrices): number {
  return fuel === "hybrid" ? prices.petrol : prices[fuel];
}
