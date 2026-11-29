import { MAX_BITS } from "./logic";
import { WIDTHS } from "./types";

interface Props {
  value: string;
  onChange: (v: string) => void;
  label?: string;
}

export function WidthSelect({ value, onChange, label = "Width" }: Props) {
  const custom = !WIDTHS.includes(value);
  return (
    <>
      <label>
        {label}{" "}
        <select value={custom ? "custom" : value} onChange={(e) => onChange(e.target.value === "custom" ? "12" : e.target.value)}>
          {WIDTHS.map((w) => (
            <option key={w} value={w}>
              {w} bits
            </option>
          ))}
          <option value="custom">Custom…</option>
        </select>
      </label>
      {custom && (
        <input
          className="base-input"
          type="number"
          min={1}
          max={MAX_BITS}
          value={value}
          aria-label={`${label} in bits`}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </>
  );
}
