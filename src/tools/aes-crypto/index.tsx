import { useEffect, useState } from "react";
import { ErrorDisplay, SendToMenu, TextPane } from "../../components/ui";
import { usePipelineInput } from "../../lib/usePipeline";
import { useToolState } from "../../lib/useToolState";
import { AesConfigToolbar } from "./AesConfigToolbar";
import { AesKeyParamsToolbar } from "./AesKeyParamsToolbar";
import { compute } from "./compute";
import { IV_LENGTH } from "./logic";
import { DEFAULTS, type Outcome, type State } from "./types";

export const TOOL_ID = "aes-crypto";

export default function AesCryptoTool() {
  const [state, setState] = useToolState<State>(TOOL_ID, DEFAULTS);
  const update = (patch: Partial<State>) => setState((s) => ({ ...s, ...patch }));
  usePipelineInput(TOOL_ID, (text) => update({ input: text }));

  const [result, setResult] = useState<Outcome | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (state.input === "") {
      setResult(null);
      setBusy(false);
      return;
    }
    let cancelled = false;
    setBusy(true);
    const timer = window.setTimeout(() => {
      compute(state)
        .then((r) => !cancelled && setResult(r))
        .catch((err: unknown) => !cancelled && setResult({ ok: false, error: err instanceof Error ? err.message : String(err) }))
        .finally(() => !cancelled && setBusy(false));
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [state]);

  const encrypting = state.direction === "encrypt";
  const output = result?.ok ? result.text : "";
  const error = result && !result.ok ? result.error : null;
  const raw = state.scheme === "raw";
  const needsPassword = !raw;
  const cipherLocked = state.scheme === "openssl";
  const cipher = cipherLocked ? "cbc" : state.cipher;
  const ivBytes = IV_LENGTH[cipher];

  return (
    <div>
      <AesConfigToolbar
        toolId={TOOL_ID}
        state={state}
        update={update}
        cipher={cipher}
        cipherLocked={cipherLocked}
        encrypting={encrypting}
        needsPassword={needsPassword}
      />

      <AesKeyParamsToolbar
        state={state}
        update={update}
        encrypting={encrypting}
        needsPassword={needsPassword}
        ivBytes={ivBytes}
      />

      <div className="panes">
        <TextPane
          label={encrypting ? "Text to encrypt" : "Encrypted text"}
          value={state.input}
          onChange={(input) => update({ input })}
          placeholder={encrypting ? "Anything you want to protect" : state.scheme === "openssl" ? "U2FsdGVkX1…" : "Paste the encrypted text"}
        />
        <TextPane
          label={encrypting ? "Encrypted text" : "Decrypted text"}
          value={output}
          actions={<SendToMenu fromToolId={TOOL_ID} value={output} />}
        />
      </div>
      {busy && <p className="status">Working…</p>}
      <ErrorDisplay error={error} title={encrypting ? "Cannot encrypt" : "Cannot decrypt"} />
      {result?.ok && result.note && (
        <p className="status status-bad" role="status">
          {result.note}
        </p>
      )}
      <p className="muted small" style={{ marginTop: "1rem" }}>
        Runs in your browser with WebCrypto; nothing is uploaded. The password and key are saved in this browser like other inputs, but never in share
        links.
        {state.scheme === "password" && " Output starts with a small authenticated header (mode, key size, iterations, salt, IV), so only this tool can decrypt it."}
        {state.scheme === "openssl" && " Matches `openssl enc -aes-…-cbc -pbkdf2 -iter N -md sha256`; AES-CBC does not detect tampering."}
        {raw && " Reusing a key + IV pair breaks AES-GCM and AES-CTR completely; leave the IV empty to get a fresh random one."}
      </p>
    </div>
  );
}
