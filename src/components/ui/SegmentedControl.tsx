import type { ReactNode } from "react";

export interface SegmentedOption<T extends string = string> {
  value: T;
  label: ReactNode;
}

interface Props<T extends string = string> {
  value: T;
  onChange: (value: T) => void;
  options: readonly (SegmentedOption<T> | T)[];
  "aria-label": string;
  className?: string;
}

/** Mutually exclusive segmented button group. */
export function SegmentedControl<T extends string = string>({
  value,
  onChange,
  options,
  "aria-label": ariaLabel,
  className,
}: Props<T>) {
  return (
    <div role="group" aria-label={ariaLabel} className={`segmented${className ? ` ${className}` : ""}`}>
      {options.map((opt) => {
        const optValue = (typeof opt === "string" ? opt : opt.value) as T;
        const optLabel = typeof opt === "string" ? opt : opt.label;
        return (
          <button
            key={optValue}
            type="button"
            className="btn-small"
            aria-pressed={value === optValue}
            onClick={() => onChange(optValue)}
          >
            {optLabel}
          </button>
        );
      })}
    </div>
  );
}
