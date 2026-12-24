import { CAR_COLOURS } from "./format";
import type { Car } from "./types";

/** Roof shapes as [distance from the front, height], both from 0 to 1. */
const SHAPES: Record<string, [number, number][]> = {
  SUV: [[0, 0.34], [0.02, 0.58], [0.25, 0.66], [0.38, 0.97], [0.5, 1], [0.86, 0.98], [0.97, 0.66], [1, 0.34]],
  Hatchback: [[0, 0.3], [0.03, 0.5], [0.24, 0.62], [0.42, 0.97], [0.55, 1], [0.83, 0.95], [0.97, 0.62], [1, 0.32]],
  Sedan: [[0, 0.3], [0.03, 0.5], [0.27, 0.62], [0.43, 0.96], [0.55, 1], [0.68, 0.96], [0.84, 0.7], [0.98, 0.66], [1, 0.32]],
  Sports: [[0, 0.32], [0.04, 0.52], [0.33, 0.66], [0.48, 0.97], [0.56, 1], [0.7, 0.92], [0.94, 0.68], [1, 0.36]],
  MUV: [[0, 0.32], [0.02, 0.52], [0.18, 0.64], [0.36, 0.97], [0.48, 1], [0.9, 0.98], [0.98, 0.62], [1, 0.32]],
  Van: [[0, 0.32], [0.02, 0.5], [0.09, 0.6], [0.22, 0.97], [0.3, 1], [0.96, 1], [1, 0.7], [1, 0.3]],
};

function outline(car: Car, length: number, height: number): string {
  const points = (SHAPES[car.body] ?? SHAPES.SUV).map(([x, y]) => [x * length, -y * height]);
  const floor = -height * 0.13;
  const steps = points.slice(1).map(([x, y], i) => {
    const [px, py] = points[i];
    return `Q ${px} ${py} ${(px + x) / 2} ${(py + y) / 2}`;
  });
  const [lastX, lastY] = points[points.length - 1];
  return `M 0 ${floor} L ${points[0].join(" ")} ${steps.join(" ")} L ${lastX} ${lastY} L ${length} ${floor} Z`;
}

/** Draws the cars over each other at true scale, using the makers' measurements. */
export function ScaleDrawing({ cars }: { cars: Car[] }) {
  const drawable = cars.filter((c) => c.length_mm && c.height_mm && c.wheelbase_mm);
  if (drawable.length === 0) return null;
  const longest = Math.max(...drawable.map((c) => c.length_mm!));
  const tallest = Math.max(...drawable.map((c) => c.height_mm!));
  const missing = cars.filter((c) => !drawable.includes(c));

  return (
    <figure className="scale">
      <svg viewBox={`-60 ${-tallest - 80} ${longest + 120} ${tallest + 330}`} role="img"
        aria-label="Side view of the cars at true scale">
        {Array.from({ length: Math.floor(longest / 1000) + 1 }, (_, metre) => (
          <g key={metre}>
            <line x1={metre * 1000} x2={metre * 1000} y1={-tallest - 60} y2={40} className="grid" />
            <text x={metre * 1000} y={175} textAnchor="middle">{metre} m</text>
          </g>
        ))}
        <line x1={-60} x2={longest + 60} y1={0} y2={0} className="ground" />
        {drawable.map((car) => {
          const [length, height, wheelbase] = [car.length_mm!, car.height_mm!, car.wheelbase_mm!];
          const wheel = height * 0.2;
          const front = (length - wheelbase) * 0.47;
          const colour = CAR_COLOURS[cars.indexOf(car)];
          return (
            <g key={car.id} stroke={colour} fill={colour} fillOpacity={0.025} strokeWidth={16}
              strokeLinejoin="round">
              <path d={outline(car, length, height)} />
              <circle cx={front} cy={-wheel} r={wheel} />
              <circle cx={front + wheelbase} cy={-wheel} r={wheel} />
            </g>
          );
        })}
      </svg>
      <figcaption>
        Length, height and wheelbase are to scale. The outlines show the body type, not the exact design.
        {missing.length > 0 && ` Size not published for ${missing.map((c) => c.model).join(", ")}.`}
      </figcaption>
    </figure>
  );
}
