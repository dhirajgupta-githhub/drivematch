import { useState, type FormEvent } from "react";
import { FACTOR_NAMES, FUEL_NAMES } from "./format";
import type { Factor, Filters, Options, Weights } from "./types";

const EXAMPLES = [
  "Safe SUV under 12 lakh",
  "Electric car with space, 15 to 25 lakh",
  "7 seater automatic under 20 lakh",
];
const BUDGETS = [600_000, 800_000, 1_000_000, 1_200_000, 1_500_000, 2_000_000, 2_500_000,
  3_500_000, 5_000_000, 10_000_000];

export function AskBar({ onAsk, message }: { onAsk: (text: string) => void; message: string }) {
  const [text, setText] = useState("");

  function submit(event: FormEvent) {
    event.preventDefault();
    if (text.trim()) onAsk(text);
  }

  return (
    <form className="ask" onSubmit={submit}>
      <svg className="hero-car" viewBox="0 0 760 190" aria-hidden="true">
        <path d="M128 158 H46 Q30 156 30 138 Q31 116 58 108 Q120 92 204 84 Q286 34 392 31 Q500 30 584 76 Q668 82 712 96 Q730 104 730 130 Q730 156 708 158 H646" />
        <path d="M218 158 H556" />
        <path d="M226 84 Q300 45 384 43 L388 82 Z M402 43 Q490 43 556 78 L406 82 Z" />
        <circle cx="173" cy="146" r="38" /><circle cx="173" cy="146" r="23" />
        <circle cx="601" cy="146" r="38" /><circle cx="601" cy="146" r="23" />
        <path className="light" d="M44 118 Q62 110 86 106 M700 100 Q718 105 724 118" />
      </svg>
      <label htmlFor="ask">What car do you need?</label>
      <div className="ask-row">
        <input id="ask" value={text} maxLength={200} placeholder={EXAMPLES[0]}
          onChange={(e) => setText(e.target.value)} />
        <button className="primary">Find cars</button>
      </div>
      <div className="examples">
        {EXAMPLES.map((example) => (
          <button type="button" key={example} onClick={() => { setText(example); onAsk(example); }}>
            {example}
          </button>
        ))}
      </div>
      <p className="ask-message" role="status">{message}</p>
    </form>
  );
}

interface FiltersProps {
  options: Options;
  filters: Filters;
  weights: Weights;
  onFilters: (filters: Filters) => void;
  onWeights: (weights: Weights) => void;
  onReset: () => void;
}

export function FilterPanel({ options, filters, weights, onFilters, onWeights, onReset }: FiltersProps) {
  const set = (change: Partial<Filters>) => onFilters({ ...filters, ...change });
  const toggle = <T,>(list: T[], item: T) =>
    list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
  const budgets = [...new Set([...BUDGETS, filters.max_price ?? 0, filters.min_price])]
    .filter(Boolean).sort((a, b) => a - b);
  const label = (price: number) =>
    price >= 1e7 ? `₹${price / 1e7} crore` : `₹${price / 1e5} lakh`;

  return (
    <aside className="filters">
      <div className="heading-row">
        <h2>Your needs</h2>
        <button className="link" onClick={onReset}>Reset</button>
      </div>

      <div className="pair">
        <label>From
          <select value={filters.min_price} onChange={(e) => set({ min_price: Number(e.target.value) })}>
            <option value={0}>Any price</option>
            {budgets.map((b) => <option key={b} value={b}>{label(b)}</option>)}
          </select>
        </label>
        <label>Up to
          <select value={filters.max_price ?? ""}
            onChange={(e) => set({ max_price: Number(e.target.value) || null })}>
            <option value="">Any price</option>
            {budgets.map((b) => <option key={b} value={b}>{label(b)}</option>)}
          </select>
        </label>
      </div>

      <fieldset>
        <legend>Fuel</legend>
        <div className="chips">
          {options.fuels.map((fuel) => (
            <button key={fuel} aria-pressed={filters.fuels.includes(fuel)}
              onClick={() => set({ fuels: toggle(filters.fuels, fuel) })}>
              {FUEL_NAMES[fuel]}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend>Body</legend>
        <div className="chips">
          {options.bodies.map((body) => (
            <button key={body} aria-pressed={filters.bodies.includes(body)}
              onClick={() => set({ bodies: toggle(filters.bodies, body) })}>
              {body}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="pair">
        <label>Gearbox
          <select value={filters.gearbox ?? ""}
            onChange={(e) => set({ gearbox: (e.target.value || null) as Filters["gearbox"] })}>
            <option value="">Any</option>
            <option value="manual">Manual</option>
            <option value="automatic">Automatic</option>
          </select>
        </label>
        <label>Seats
          <select value={filters.min_seats ?? ""}
            onChange={(e) => set({ min_seats: Number(e.target.value) || null })}>
            <option value="">Any</option>
            {[4, 5, 6, 7, 8].map((n) => <option key={n} value={n}>{n} or more</option>)}
          </select>
        </label>
      </div>

      <fieldset>
        <legend>What matters most</legend>
        {(Object.keys(FACTOR_NAMES) as Factor[]).map((factor) => (
          <label className="slider" key={factor}>
            <span>{FACTOR_NAMES[factor]}</span>
            <output>{weights[factor]}</output>
            <input type="range" min={0} max={5} value={weights[factor]}
              onChange={(e) => onWeights({ ...weights, [factor]: Number(e.target.value) })} />
          </label>
        ))}
      </fieldset>
    </aside>
  );
}
