import { SegmentedControl, ShareButton } from "../../components/ui";
import type { ByteFormat, KeyBits, Mode } from "./logic";
import type { Direction, Scheme, State } from "./types";

interface Props {
  toolId: string;
  state: State;
  update: (p: Partial<State>) => void;
  cipher: Mode;
  cipherLocked: boolean;
  encrypting: boolean;
  needsPassword: boolean;
}

export function AesConfigToolbar({ toolId, state, update, cipher, cipherLocked, encrypting, needsPassword }: Props) {
  return (
    <div className="toolbar">
      <SegmentedControl
        aria-label="Direction"
        value={state.direction}
        onChange={(d) => update({ direction: d as Direction })}
        options={[
          { value: "encrypt", label: "Encrypt" },
          { value: "decrypt", label: "Decrypt" },
        ]}
      />
      <label>
        Method{" "}
        <select value={state.scheme} onChange={(e) => update({ scheme: e.target.value as Scheme })}>
          <option value="password">Password (self-describing)</option>
          <option value="openssl">Password (OpenSSL compatible)</option>
          <option value="raw">Raw key + IV</option>
        </select>
      </label>
      <label>
        Mode{" "}
        <select value={cipher} disabled={cipherLocked} onChange={(e) => update({ cipher: e.target.value as Mode })}>
          <option value="gcm">AES-GCM (authenticated)</option>
          <option value="cbc">AES-CBC</option>
          <option value="ctr">AES-CTR</option>
        </select>
      </label>
      {(state.scheme !== "password" || encrypting) && (
        <label>
          Key size{" "}
          <select value={state.keyBits} disabled={state.scheme === "password" && !encrypting} onChange={(e) => update({ keyBits: Number(e.target.value) as KeyBits })}>
            <option value={128}>128 bit</option>
            <option value={192}>192 bit</option>
            <option value={256}>256 bit</option>
          </select>
        </label>
      )}
      {needsPassword && (state.scheme === "openssl" || encrypting) && (
        <label>
          PBKDF2 iterations{" "}
          <input
            className="base-input"
            style={{ width: "7rem" }}
            value={state.iterations}
            inputMode="numeric"
            onChange={(e) => update({ iterations: e.target.value.replace(/[^\d]/g, "") })}
          />
        </label>
      )}
      <label>
        Encrypted text as{" "}
        <select value={state.outFormat} onChange={(e) => update({ outFormat: e.target.value as ByteFormat })}>
          <option value="base64">Base64</option>
          <option value="base64url">Base64 (URL-safe)</option>
          <option value="hex">Hex</option>
        </select>
      </label>
      <ShareButton toolId={toolId} state={{ ...state, password: "", key: "", iv: "", input: "" }} />
    </div>
  );
}
