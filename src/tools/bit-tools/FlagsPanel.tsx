import { useMemo } from "react";
import { ErrorDisplay, ResultRow } from "../../components/ui";
import { applyBitOp, decodeFlags, groupBinary, parseFlagDefinitions, parseInteger, type BitOp } from "./logic";
import { parseWidth, type State } from "./types";
import { WidthSelect } from "./WidthSelect";

interface Props {
  state: State;
  update: (p: Partial<State>) => void;
}

export function FlagsPanel({ state, update }: Props) {
  const parsed = useMemo(() => parseInteger(state.flagValue), [state.flagValue]);
  const width = parseWidth(state.flagBits, 64) ?? 8;
  const defs = useMemo(() => parseFlagDefinitions(state.flagDefs), [state.flagDefs]);

  const value = parsed.ok ? parsed.value : null;
  const masked = value !== null && value >= 0n ? value & ((1n << BigInt(width)) - 1n) : null;
  const decoded = masked !== null ? decodeFlags(masked, defs.flags) : null;

  const setValue = (next: bigint) => update({ flagValue: `0x${next.toString(16).toUpperCase()}` });
  const op = (kind: BitOp, operand = 0n) => masked !== null && setValue(applyBitOp(masked, kind, operand, width));

  const error = !parsed.ok ? parsed.error : value !== null && value < 0n ? "Use a non-negative number, or the Two's complement section for negative values." : null;

  return (
    <>
      <div className="toolbar">
        <label>
          Value{" "}
          <input
            className="base-input"
            style={{ width: "14rem" }}
            value={state.flagValue}
            spellCheck={false}
            placeholder="5, 0x05, 0b101"
            onChange={(e) => update({ flagValue: e.target.value })}
          />
        </label>
        <WidthSelect value={state.flagBits} onChange={(flagBits) => update({ flagBits })} />
        <button type="button" className="btn-small" onClick={() => op("not")} disabled={masked === null}>
          NOT
        </button>
        <button type="button" className="btn-small" onClick={() => op("shl", 1n)} disabled={masked === null}>
          {"<< 1"}
        </button>
        <button type="button" className="btn-small" onClick={() => op("shr", 1n)} disabled={masked === null}>
          {">> 1"}
        </button>
        <button type="button" className="btn-small" onClick={() => setValue(0n)}>
          Zero
        </button>
      </div>
      <ErrorDisplay error={error} title="Cannot read the value" />
      {value !== null && masked !== null && masked !== value && (
        <p className="status status-bad" role="status">
          Only the lowest {width} bits are shown; the value has higher bits set.
        </p>
      )}

      {masked !== null && (
        <>
          <fieldset style={{ border: "1px solid var(--colorNeutralStroke2)", borderRadius: "var(--borderRadiusMedium)", margin: "0 0 1rem" }}>
            <legend>Bits (click to toggle)</legend>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.25rem" }}>
              {Array.from({ length: width }, (_, i) => width - 1 - i).map((bit) => {
                const on = ((masked >> BigInt(bit)) & 1n) === 1n;
                return (
                  <button
                    key={bit}
                    type="button"
                    className="btn-small"
                    aria-pressed={on}
                    aria-label={`Bit ${bit}`}
                    title={`Bit ${bit} = ${1n << BigInt(bit)}`}
                    onClick={() => op("toggle", BigInt(bit))}
                    style={{ minWidth: "2.2rem", flexDirection: "column", height: "auto", padding: "0.15rem 0.3rem" }}
                  >
                    <span style={{ fontSize: "0.65rem", opacity: 0.7 }}>{bit}</span>
                    <span>{on ? "1" : "0"}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>
          <dl className="results">
            <ResultRow label="Decimal" copy={masked.toString()}>{masked.toString()}</ResultRow>
            <ResultRow label="Hex" copy={`0x${masked.toString(16).toUpperCase()}`}>0x{masked.toString(16).toUpperCase().padStart(Math.ceil(width / 4), "0")}</ResultRow>
            <ResultRow label="Binary" copy={masked.toString(2).padStart(width, "0")}>{groupBinary(masked.toString(2).padStart(width, "0"))}</ResultRow>
            {decoded && defs.flags.length > 0 && (
              <ResultRow label="Flags set" copy={decoded.set.join(" | ")}>
                {decoded.set.length > 0 ? decoded.set.join(" | ") : "(none)"}
                {decoded.unknown !== 0n ? `  + unnamed bits 0x${decoded.unknown.toString(16).toUpperCase()}` : ""}
              </ResultRow>
            )}
          </dl>
        </>
      )}

      <div className="pane" style={{ marginTop: "1rem" }}>
        <div className="pane-header">
          <label htmlFor="flag-defs">Flag names (NAME = value, NAME: 4, EXEC = 1 &lt;&lt; 2, bit 5 ARCHIVE)</label>
        </div>
        <textarea
          id="flag-defs"
          className="pane-text"
          rows={6}
          value={state.flagDefs}
          spellCheck={false}
          onChange={(e) => update({ flagDefs: e.target.value })}
        />
      </div>
      <ErrorDisplay error={defs.errors.length > 0 ? defs.errors.join("\n") : null} title="Flag definitions" />
      {masked !== null && defs.flags.length > 0 && (
        <div className="toolbar" style={{ marginTop: "0.75rem" }}>
          {defs.flags.map((flag) => {
            const on = (masked & flag.mask) === flag.mask;
            return (
              <button
                key={flag.name}
                type="button"
                className="btn-small"
                aria-pressed={on}
                title={`mask 0x${flag.mask.toString(16).toUpperCase()}`}
                onClick={() => setValue(on ? masked & ~flag.mask : masked | flag.mask)}
              >
                {flag.name}
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}
