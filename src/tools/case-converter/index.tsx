import { useMemo } from "react";
import { SendToMenu, ShareButton, TextPane } from "../../components/ui";
import { usePipelineInput } from "../../lib/usePipeline";
import { useToolState } from "../../lib/useToolState";
import { CASE_STYLES, convertCase, type CaseStyle } from "./logic";

export const TOOL_ID = "case-converter";

interface State {
  input: string;
  style: CaseStyle;
}

const DEFAULTS: State = { input: "", style: "camel" };

export default function CaseConverterTool() {
  const [state, setState] = useToolState<State>(TOOL_ID, DEFAULTS);
  const update = (patch: Partial<State>) => setState((s) => ({ ...s, ...patch }));
  usePipelineInput(TOOL_ID, (text) => update({ input: text }));

  const output = useMemo(() => convertCase(state.input, state.style), [state.input, state.style]);

  return (
    <div>
      <div className="toolbar">
        <label>
          Style{" "}
          <select value={state.style} onChange={(e) => update({ style: e.target.value as CaseStyle })}>
            {CASE_STYLES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <ShareButton toolId={TOOL_ID} state={state} />
        <button type="button" className="btn-small" onClick={() => update({ input: "" })} disabled={!state.input}>
          Clear
        </button>
      </div>
      <div className="panes">
        <TextPane
          label="Text"
          value={state.input}
          onChange={(input) => update({ input })}
          placeholder={"user_first_name\nparseXMLHttpRequest\nMy Page Title"}
        />
        <TextPane label="Converted" value={output} actions={<SendToMenu fromToolId={TOOL_ID} value={output} />} />
      </div>
    </div>
  );
}
