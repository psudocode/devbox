import { SegmentedControl, ShareButton } from "../../components/ui";
import { useToolState } from "../../lib/useToolState";
import { EndiannessPanel } from "./EndiannessPanel";
import { FlagsPanel } from "./FlagsPanel";
import { TwosComplementPanel } from "./TwosComplementPanel";
import { DEFAULTS, SECTIONS, type Section, type State } from "./types";

export const TOOL_ID = "bit-tools";

export default function BitToolsTool() {
  const [state, setState] = useToolState<State>(TOOL_ID, DEFAULTS);
  const update = (patch: Partial<State>) => setState((s) => ({ ...s, ...patch }));

  return (
    <div>
      <div className="toolbar">
        <SegmentedControl
          aria-label="Tool"
          value={state.section}
          onChange={(section) => update({ section: section as Section })}
          options={SECTIONS.map(({ id, label }) => ({ value: id, label }))}
        />
        <ShareButton toolId={TOOL_ID} state={state} />
      </div>
      {state.section === "twos" && <TwosComplementPanel state={state} update={update} />}
      {state.section === "endian" && <EndiannessPanel state={state} update={update} />}
      {state.section === "flags" && <FlagsPanel state={state} update={update} />}
    </div>
  );
}
