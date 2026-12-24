import type { Car, EnergyPrices, Filters, Options, Recommendation, Resale, Understood, Weights, WorldEv } from "./types";

async function call<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(path, body === undefined ? undefined : {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`Request failed (${response.status})`);
  return response.json();
}

export const getOptions = () => call<Options>("/api/options");
export const understand = (text: string) =>
  call<Understood>(`/api/understand?q=${encodeURIComponent(text)}`);
export const recommend = (filters: Filters, weights: Weights, energy: EnergyPrices) =>
  call<Recommendation>("/api/recommend", { ...filters, weights, energy });
export const bestByFuel = (filters: Filters, weights: Weights, energy: EnergyPrices) =>
  call<Car[]>("/api/best-by-fuel", { ...filters, weights, energy });
export const findCars = (text: string) => call<Car[]>(`/api/cars?q=${encodeURIComponent(text)}`);
export const getCar = (id: string) => call<Car>(`/api/cars/${encodeURIComponent(id)}`);
export const getWorldEvs = () => call<WorldEv[]>("/api/world-evs");
export const createRoom = (cars: string[]) => call<{ room: string }>("/api/rooms", { cars });
export const getResale = (id: string, kmPerYear: number) =>
  call<Resale>(`/api/cars/${encodeURIComponent(id)}/resale?km_per_year=${kmPerYear}`);
