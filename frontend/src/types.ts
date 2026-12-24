export type Fuel = "petrol" | "diesel" | "cng" | "hybrid" | "electric";
export type Factor = "price" | "safety" | "performance" | "space" | "running_cost";

export interface Car {
  id: string;
  brand: string;
  model: string;
  variant: string;
  body: string;
  fuel: Fuel;
  gearbox: "manual" | "automatic";
  price: number;
  price_region: string;
  engine_cc: number | null;
  power_ps: number | null;
  torque_nm: number | null;
  mileage_kmpl: number | null;
  mileage_km_per_kg: number | null;
  battery_kwh: number | null;
  range_km: number | null;
  seats: number | null;
  length_mm: number | null;
  width_mm: number | null;
  height_mm: number | null;
  wheelbase_mm: number | null;
  boot_litres: number | null;
  airbags: number | null;
  ncap_stars: number | null;
  ncap_adult: number | null;
  ncap_child: number | null;
  ncap_year: number | null;
  maker_page: string;
  cost_per_km: number | null;
}

export interface Result {
  car: Car;
  score: number;
  factors: Record<Factor, number | null>;
  other_variants: number;
}

export interface Recommendation {
  matching_cars: number;
  matching_models: number;
  results: Result[];
}

export interface Options {
  cars: number;
  models: number;
  brands: number;
  fuels: Fuel[];
  bodies: string[];
}

export interface Filters {
  min_price: number;
  max_price: number | null;
  min_seats: number | null;
  fuels: Fuel[];
  bodies: string[];
  gearbox: "manual" | "automatic" | null;
}

export type Weights = Record<Factor, number>;
export type EnergyPrices = Record<"petrol" | "diesel" | "cng" | "electric", number>;

export type Understood = Partial<Filters> & { priorities?: Factor[] };

export interface WorldEv {
  id: string;
  brand: string;
  model: string;
  version: string;
  year: number;
  markets: string[];
  status: string | null;
  ranges: Partial<Record<"wltp" | "epa" | "cltc" | "nedc" | "other", number>>;
  battery_kwh: number;
  power_kw: number;
  torque_nm: number | null;
  fast_charge_kw: number | null;
  zero_to_100_s: number | null;
  top_speed_kmh: number | null;
  weight_kg: number | null;
}

export interface Resale {
  years: { year: number; value: number; low: number; high: number }[];
  listings: number;
  basis: "model" | "brand" | "similar";
}

export interface RoomState {
  cars: string[];
  people: number;
  votes: Record<string, number>;
  my_vote: string | null;
}
