import { bytesToText, randomBytes } from "./logic";
import type { State } from "./types";

interface Props {
  state: State;
  update: (p: Partial<State>) => void;
  encrypting: boolean;
  needsPassword: boolean;
  ivBytes: number;
}

export function AesKeyParamsToolbar({ state, update, encrypting, needsPassword, ivBytes }: Props) {
  const randomIv = () => {
    const bytes = randomBytes(ivBytes);
    update({ iv: bytesToText(bytes, state.outFormat === "hex" ? "hex" : "base64") });
  };
  const randomKey = () => {
    const bytes = randomBytes(state.keyBits / 8);
    update({ key: bytesToText(bytes, state.outFormat === "hex" ? "hex" : "base64") });
  };

  if (needsPassword) {
    return (
      <div className="toolbar">
        <label>
          Password{" "}
          <input
            className="base-input"
            style={{ width: "18rem" }}
            type="password"
            autoComplete="off"
            value={state.password}
            onChange={(e) => update({ password: e.target.value })}
          />
        </label>
      </div>
    );
  }

  return (
    <div className="toolbar">
      <label>
        Key ({state.outFormat === "hex" ? "hex" : "Base64"}){" "}
        <input
          className="base-input"
          style={{ width: "24rem" }}
          type="password"
          autoComplete="off"
          spellCheck={false}
          value={state.key}
          onChange={(e) => update({ key: e.target.value })}
        />
      </label>
      <button type="button" className="btn-small" onClick={randomKey}>
        Random key
      </button>
      <label>
        IV ({ivBytes} bytes){" "}
        <input
          className="base-input"
          style={{ width: "20rem" }}
          spellCheck={false}
          disabled={state.prependIv && !encrypting}
          placeholder={encrypting ? "empty = random" : state.prependIv ? "taken from the data" : ""}
          value={state.iv}
          onChange={(e) => update({ iv: e.target.value })}
        />
      </label>
      <button type="button" className="btn-small" onClick={randomIv} disabled={state.prependIv && !encrypting}>
        Random IV
      </button>
      <label>
        <input type="checkbox" checked={state.prependIv} onChange={(e) => update({ prependIv: e.target.checked })} /> IV is the first {ivBytes} bytes of the data
      </label>
    </div>
  );
}
