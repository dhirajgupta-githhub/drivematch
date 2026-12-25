import { useEffect, useRef, useState } from "react";
import { bestByFuel, createRoom, getCar, getOptions, recommend, understand } from "./api";
import { Compare } from "./Compare";
import { AskBar, FilterPanel } from "./Finder";
import { CAR_COLOURS, FACTOR_NAMES, FUEL_NAMES, MAX_COMPARE, rupees } from "./format";
import { Results } from "./Results";
import { RoomBar } from "./RoomBar";
import type { Car, EnergyPrices, Factor, Filters, Options, Recommendation, Understood, Weights } from "./types";
import { useRoom } from "./useRoom";
import { World } from "./World";

const NO_FILTERS: Filters = {
  min_price: 0, max_price: null, min_seats: null, fuels: [], bodies: [], gearbox: null,
};
const EQUAL: Weights = { price: 3, safety: 3, performance: 3, space: 3, running_cost: 3 };
const ENERGY: EnergyPrices = { petrol: 100, diesel: 90, cng: 80, electric: 8 };

function describe(u: Understood): string {
  const parts = [
    u.min_seats && `${u.min_seats} or more seats`,
    u.gearbox,
    u.fuels?.map((f) => FUEL_NAMES[f]).join(" or "),
    u.bodies?.join(" or "),
    u.min_price && `from ${rupees(u.min_price)}`,
    u.max_price && `up to ${rupees(u.max_price)}`,
    u.priorities && `priority on ${u.priorities.map((p) => FACTOR_NAMES[p].toLowerCase()).join(" and ")}`,
  ].filter(Boolean);
  return parts.length
    ? `Understood: ${parts.join(", ")}.`
    : "I couldn't find a budget, fuel, body type or seats in that. Try one of the examples.";
}

export default function App() {
  const [options, setOptions] = useState<Options | null>(null);
  const [filters, setFilters] = useState(NO_FILTERS);
  const [weights, setWeights] = useState(EQUAL);
  const [energy, setEnergy] = useState(ENERGY);
  const [data, setData] = useState<Recommendation | null>(null);
  const [selected, setSelected] = useState<Car[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [roomCode, setRoomCode] = useState(() => new URLSearchParams(location.search).get("room"));
  const room = useRoom(roomCode);
  const knownCars = useRef(new Map<string, Car>());
  const restored = useRef(false);

  const failed = () => setError("Could not reach the server. Wait a moment, then reload the page.");
  const showCompare = () =>
    document.getElementById("compare")?.scrollIntoView({ block: "start" });

  useEffect(() => {
    getOptions().then(setOptions).catch(failed);
    // A shared link holds the compared cars, like ?cars=id1,id2
    const ids = new URLSearchParams(location.search).get("cars")?.split(",").slice(0, MAX_COMPARE) ?? [];
    Promise.allSettled([...new Set(ids)].map(getCar)).then((cars) => {
      setSelected(cars.flatMap((c) => (c.status === "fulfilled" ? [c.value] : [])));
      restored.current = true;
    });
  }, []);

  useEffect(() => {
    if (!restored.current) return;
    const ids = selected.map((c) => c.id).join(",");
    const query = roomCode ? `?room=${roomCode}` : ids ? `?cars=${ids}` : "";
    history.replaceState(null, "", location.pathname + query);
  }, [selected, roomCode]);

  // In a live room, the server's list of cars is the one everybody sees
  const roomCars = room.state?.cars.join(",");
  useEffect(() => {
    if (roomCars === undefined) return;
    let current = true;
    Promise.all((roomCars ? roomCars.split(",") : [])
      .map(async (id) => knownCars.current.get(id) ?? getCar(id)))
      .then((cars) => { if (current) setSelected(cars); })
      .catch(() => { if (current) failed(); });
    return () => { current = false; };
  }, [roomCars]);

  useEffect(() => {
    let current = true;
    const timer = setTimeout(() => {
      recommend(filters, weights, energy)
        .then((result) => { if (current) { setData(result); setError(""); } })
        .catch(() => { if (current) failed(); });
    }, 150);
    return () => { current = false; clearTimeout(timer); };
  }, [filters, weights, energy]);

  async function ask(text: string) {
    try {
      const { priorities, ...found } = await understand(text);
      setMessage(describe({ priorities, ...found }));
      if (!priorities && Object.keys(found).length === 0) return;
      setFilters({ ...NO_FILTERS, ...found });
      setWeights(priorities
        ? Object.fromEntries((Object.keys(EQUAL) as Factor[])
          .map((f) => [f, priorities.includes(f) ? 5 : 2])) as Weights
        : EQUAL);
    } catch { failed(); }
  }

  function choose(cars: Car[]) {
    cars.forEach((car) => knownCars.current.set(car.id, car));
    if (roomCode && room.status === "live") room.send({ type: "cars", cars: cars.map((c) => c.id) });
    else if (!roomCode) setSelected(cars);
  }
  const add = (car: Car) => {
    if (selected.length < MAX_COMPARE && !selected.some((c) => c.id === car.id)) choose([...selected, car]);
  };
  const remove = (car: Car) => choose(selected.filter((c) => c.id !== car.id));
  const toggle = (car: Car) => (selected.some((c) => c.id === car.id) ? remove(car) : add(car));

  async function compareFuels() {
    try {
      choose(await bestByFuel(filters, weights, energy));
      showCompare();
    } catch { failed(); }
  }

  async function startRoom() {
    try {
      setRoomCode((await createRoom(selected.map((c) => c.id))).room);
    } catch { failed(); }
  }

  return (
    <>
      <header className="top">
        <h1>DriveMatch <small>by Dhiraj Kumar</small></h1>
        <nav><a href="#compare">Compare fuels</a><a href="#world">World EVs</a></nav>
        {options && <p>{options.cars.toLocaleString("en-IN")} new car variants from {options.brands} brands in India</p>}
      </header>
      <main>
        <AskBar onAsk={ask} message={message} />
        {error && <p className="error" role="alert">{error}</p>}
        <div className="finder">
          {options && (
            <FilterPanel options={options} filters={filters} weights={weights} onFilters={setFilters}
              onWeights={setWeights} onReset={() => { setFilters(NO_FILTERS); setWeights(EQUAL); setMessage(""); }} />
          )}
          <section>
            <div className="heading-row">
              <h2>Best matches</h2>
              {data && <span>{data.matching_models} models, {data.matching_cars} variants</span>}
            </div>
            {data ? <Results data={data} selected={selected} onToggle={toggle} />
              : !error && <p className="empty">Loading cars. The first visit can take a minute.</p>}
          </section>
        </div>
        <Compare cars={selected} energy={energy} onEnergy={setEnergy} onAdd={add} onRemove={remove}
          onBestByFuel={compareFuels} votes={room.status === "live" ? room.state : null}
          onVote={(car) => room.send({ type: "vote", car: car.id })}
          roomBar={<RoomBar code={roomCode} status={room.status} people={room.state?.people ?? 1}
            onStart={startRoom} onLeave={() => setRoomCode(null)} />} />
        <World />
      </main>
      <footer>
        <p className="maker">
          Designed and built by <strong>Dhiraj Kumar</strong>{" "}
          <a href="https://github.com/dhirajgupta-githhub">GitHub</a>{" "}
          <a href="https://www.linkedin.com/in/dhirajkumar231">LinkedIn</a>
        </p>
        <p>
          Indian car data from <a href="https://carunbox.com">CarUnbox</a>, licensed under{" "}
          <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>, as of 30 November 2026.
          Prices are ex-showroom and can change, so check with the maker before you buy. Worldwide electric car
          data from <a href="https://github.com/open-ev-data/open-ev-data-dataset">OpenEV Data</a>, December 2025.
        </p>
        <p>
          Scores compare each car with the others that match your needs. Safety uses the Bharat NCAP crash test
          points and airbags. When a maker does not publish a figure, it counts as 40 out of 100.
        </p>
      </footer>
      {selected.length > 0 && (
        <div className="tray">
          <span>
            {selected.map((car, i) => <i key={car.id} className="dot" style={{ background: CAR_COLOURS[i] }} />)}
            {selected.length} of {MAX_COMPARE} cars chosen
          </span>
          <button className="primary" onClick={showCompare}>See comparison</button>
        </div>
      )}
    </>
  );
}
