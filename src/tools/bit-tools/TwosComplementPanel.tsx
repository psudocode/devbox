import { useMemo } from "react";
import { ErrorDisplay, ResultRow } from "../../components/ui";
import { groupBinary, MAX_BITS, parseInteger, twosComplement } from "./logic";
import { parseWidth, type State } from "./types";
import { WidthSelect } from "./WidthSelect";

interface Props {
  state: State;
  update: (p: Partial<State>) => void;
}

export function TwosComplementPanel({ state, update }: Props) {
  const parsed = useMemo(() => parseInteger(state.value), [state.value]);
  const width = parseWidth(state.bits);
  const result = parsed.ok && width ? twosComplement(parsed.value, width) : null;
  const error = !parsed.ok ? parsed.error : width ? null : `Width must be a whole number from 1 to ${MAX_BITS}.`;

  return (
    <>
      <div className="toolbar">
        <label>
          Number{" "}
          <input
            className="base-input"
            style={{ width: "16rem" }}
            value={state.value}
            spellCheck={false}
            placeholder="-1, 255, 0xFF, 0b1010"
            onChange={(e) => update({ value: e.target.value })}
          />
        </label>
        <WidthSelect value={state.bits} onChange={(bits) => update({ bits })} />
      </div>
      <ErrorDisplay error={error} title="Cannot convert" />
      {result && (
        <>
          {!result.fits && (
            <p className="status status-bad" role="status">
              {parsed.ok ? parsed.value.toString() : ""} does not fit in {result.bits} bits (signed {result.minSigned.toString()} to{" "}
              {result.maxSigned.toString()}, unsigned 0 to {result.maxUnsigned.toString()}). It wrapped around.
            </p>
          )}
          <dl className="results">
            <ResultRow label="Signed" copy={result.signed.toString()}>{result.signed.toString()}</ResultRow>
            <ResultRow label="Unsigned" copy={result.unsigned.toString()}>{result.unsigned.toString()}</ResultRow>
            <ResultRow label="Binary" copy={result.binary}>{groupBinary(result.binary)}</ResultRow>
            <ResultRow label="Hex" copy={`0x${result.hex}`}>0x{result.hex}</ResultRow>
            <ResultRow label="Signed range">
              {result.minSigned.toString()} … {result.maxSigned.toString()}
            </ResultRow>
            <ResultRow label="Unsigned range">0 … {result.maxUnsigned.toString()}</ResultRow>
          </dl>
          {result.steps && (
            <details open style={{ marginTop: "1rem" }}>
              <summary>How to get this by hand</summary>
              <ol>
                <li>
                  Write the absolute value in {result.bits} bits: <code>{groupBinary(result.steps.absolute)}</code>
                </li>
                <li>
                  Flip every bit: <code>{groupBinary(result.steps.inverted)}</code>
                </li>
                <li>
                  Add one: <code>{groupBinary(result.steps.plusOne)}</code>
                </li>
              </ol>
            </details>
          )}
        </>
      )}
    </>
  );
}
