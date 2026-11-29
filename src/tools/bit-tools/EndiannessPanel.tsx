import { useMemo } from "react";
import { ErrorDisplay, ResultRow, SegmentedControl } from "../../components/ui";
import { bigIntToBytes, bytesToHex, endianness, MAX_BITS, parseHexBytes, parseInteger } from "./logic";
import { parseWidth, type State } from "./types";

interface Props {
  state: State;
  update: (p: Partial<State>) => void;
}

export function EndiannessPanel({ state, update }: Props) {
  const analysis = useMemo(() => {
    if (state.endianKind === "bytes") {
      const bytes = parseHexBytes(state.bytesText);
      return bytes.ok ? { ok: true as const, bytes: bytes.bytes } : bytes;
    }
    const value = parseInteger(state.bytesText);
    const size = parseWidth(state.endianSize, MAX_BITS / 8);
    if (!value.ok) return value;
    if (!size) return { ok: false as const, error: `Size must be a whole number from 1 to ${MAX_BITS / 8} bytes.` };
    if (value.value < 0n) return { ok: false as const, error: "Use a non-negative number, or the Two's complement section for negative values." };
    if (value.value >> BigInt(size * 8) !== 0n) return { ok: false as const, error: `${value.value.toString()} needs more than ${size} byte${size === 1 ? "" : "s"}.` };
    return { ok: true as const, bytes: bigIntToBytes(value.value, size, false) };
  }, [state.bytesText, state.endianKind, state.endianSize]);

  const view = analysis.ok ? endianness(analysis.bytes) : null;
  const hex = (n: bigint, size: number) => `0x${n.toString(16).toUpperCase().padStart(size * 2, "0")}`;

  return (
    <>
      <div className="toolbar">
        <SegmentedControl
          aria-label="Input"
          value={state.endianKind}
          onChange={(kind) => update({ endianKind: kind })}
          options={[
            { value: "bytes", label: "Bytes (hex)" },
            { value: "integer", label: "Integer" },
          ]}
        />
        <label>
          {state.endianKind === "bytes" ? "Bytes" : "Number"}{" "}
          <input
            className="base-input"
            style={{ width: "20rem" }}
            value={state.bytesText}
            spellCheck={false}
            placeholder={state.endianKind === "bytes" ? "12 34 56 78  or  0x12345678" : "305419896 or 0x12345678"}
            onChange={(e) => update({ bytesText: e.target.value })}
          />
        </label>
        {state.endianKind === "integer" && (
          <label>
            Size{" "}
            <select value={state.endianSize} onChange={(e) => update({ endianSize: e.target.value })}>
              {["1", "2", "4", "8", "16", "32"].map((s) => (
                <option key={s} value={s}>
                  {s} byte{s === "1" ? "" : "s"}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <ErrorDisplay error={analysis.ok ? null : analysis.error} title="Cannot read the bytes" />
      {view && (
        <dl className="results">
          <ResultRow label={state.endianKind === "integer" ? "Big endian bytes" : "As entered"} copy={bytesToHex(view.input)}>
            {bytesToHex(view.input)}
          </ResultRow>
          <ResultRow label={state.endianKind === "integer" ? "Little endian bytes" : "Reversed (byte swap)"} copy={bytesToHex(view.swapped)}>
            {bytesToHex(view.swapped)}
          </ResultRow>
          <ResultRow label="Read as big endian" copy={view.asBigEndian.toString()}>
            {view.asBigEndian.toString()} ({hex(view.asBigEndian, view.size)})
          </ResultRow>
          <ResultRow label="Read as little endian" copy={view.asLittleEndian.toString()}>
            {view.asLittleEndian.toString()} ({hex(view.asLittleEndian, view.size)})
          </ResultRow>
          {view.wordSwapped && view.size > 4 && (
            <ResultRow label="Each 32-bit word swapped" copy={bytesToHex(view.wordSwapped)}>
              {bytesToHex(view.wordSwapped)}
            </ResultRow>
          )}
        </dl>
      )}
      <p className="muted small" style={{ marginTop: "1rem" }}>
        Network byte order is big endian (most significant byte first); x86 and ARM (little-endian mode) store the least significant byte first.
      </p>
    </>
  );
}
