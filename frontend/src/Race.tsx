import { useEffect, useRef, useState } from "react";
import { CAR_COLOURS } from "./format";
import type { WorldEv } from "./types";
import { evName } from "./World";

interface Props {
  cars: WorldEv[];
  onRemove: (car: WorldEv) => void;
}

/** Plays each car's published 0 to 100 km/h time in real time. */
export function Race({ cars, onRemove }: Props) {
  const [seconds, setSeconds] = useState<number | null>(null);
  const frame = useRef(0);
  const slowest = Math.max(0, ...cars.map((c) => c.zero_to_100_s!));
  const ids = cars.map((c) => c.id).join();

  useEffect(() => { // a changed line-up goes back to the start
    cancelAnimationFrame(frame.current);
    setSeconds(null);
    return () => cancelAnimationFrame(frame.current);
  }, [ids]);

  function start() {
    cancelAnimationFrame(frame.current);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setSeconds(slowest); return; }
    const began = performance.now();
    const tick = (now: number) => {
      const passed = Math.min(Math.max(0, (now - began) / 1000), slowest);
      setSeconds(passed);
      if (passed < slowest) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }

  const running = seconds !== null && seconds < slowest;
  return (
    <div className="race">
      <div className="heading-row">
        <strong className="clock">{(seconds ?? 0).toFixed(1)} s</strong>
        <button className="primary" disabled={cars.length === 0} onClick={start}>
          {seconds === null ? "Start race" : running ? "Restart" : "Race again"}
        </button>
      </div>
      {cars.length === 0 && <p className="empty">Add a car from the table below.</p>}
      <ol>
        {cars.map((car, i) => {
          const time = car.zero_to_100_s!;
          const speed = Math.min(1, (seconds ?? 0) / time) * 100;
          return (
            <li key={car.id} style={{ color: CAR_COLOURS[i] }}>
              <div className="lane-name">
                <span>{evName(car)}</span>
                <span>{speed >= 100 ? `${time} s` : `${Math.floor(speed)} km/h`}</span>
              </div>
              <div className="lane">
                <i style={{ transform: `scaleX(${speed / 100})` }} />
                <svg viewBox="0 0 48 18" style={{ left: `calc(${speed}% - ${(speed / 100) * 48}px)` }} aria-hidden="true">
                  <path d="M1 13 L2 9 Q8 7 13 6 Q19 1 27 1 Q34 1 39 6 L46 8 L47 13 Z" />
                  <circle cx="11" cy="13" r="4" /><circle cx="37" cy="13" r="4" />
                </svg>
              </div>
              <button className="link" onClick={() => onRemove(car)} aria-label={`Remove ${evName(car)} from the race`}>
                Remove
              </button>
            </li>
          );
        })}
      </ol>
      <p className="note">Uses each maker's 0 to 100 km/h time, with steady acceleration. Real cars pull harder at the start.</p>
    </div>
  );
}
