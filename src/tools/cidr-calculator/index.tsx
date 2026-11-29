import { useMemo } from "react";
import { ErrorDisplay, ResultRow, SegmentedControl, ShareButton } from "../../components/ui";
import { useToolState } from "../../lib/useToolState";
import { analyzeCidr, containsIp, convertIp, splitCidr } from "./logic";

export const TOOL_ID = "cidr-calculator";

type Mode = "subnet" | "convert";

interface State {
  mode: Mode;
  cidr: string;
  /** Optional IP to test against the block. */
  check: string;
  /** Optional new prefix to split the block into. */
  splitPrefix: string;
  ip: string;
}

const DEFAULTS: State = { mode: "subnet", cidr: "192.168.1.10/24", check: "", splitPrefix: "", ip: "192.168.1.10" };

function SubnetView({ state, update }: { state: State; update: (p: Partial<State>) => void }) {
  const result = useMemo(() => analyzeCidr(state.cidr), [state.cidr]);
  const member = state.check.trim() ? containsIp(state.cidr, state.check) : undefined;
  const split = useMemo(
    () => (state.splitPrefix.trim() && result.ok ? splitCidr(state.cidr, Number(state.splitPrefix)) : undefined),
    [state.cidr, state.splitPrefix, result.ok],
  );
  const n = result.ok ? result.network : null;

  return (
    <div>
      <div className="toolbar">
        <label>
          IP or CIDR{" "}
          <input value={state.cidr} onChange={(e) => update({ cidr: e.target.value })} placeholder="192.168.1.10/24 or 2001:db8::/32" spellCheck={false} />
        </label>
        <label>
          Contains IP?{" "}
          <input value={state.check} onChange={(e) => update({ check: e.target.value })} placeholder="192.168.1.77" spellCheck={false} />
        </label>
        <label>
          Split into /{" "}
          <input value={state.splitPrefix} onChange={(e) => update({ splitPrefix: e.target.value })} inputMode="numeric" size={4} placeholder="26" />
        </label>
        <ShareButton toolId={TOOL_ID} state={state} />
      </div>
      {!result.ok && state.cidr.trim() && <ErrorDisplay error={result.error} />}
      {n && (
        <dl className="result-list">
          <ResultRow label="Network" copy={`${n.network}/${n.prefix}`}>{`${n.network}/${n.prefix}`}</ResultRow>
          {n.netmask && <ResultRow label="Netmask" copy={n.netmask}>{n.netmask}</ResultRow>}
          {n.wildcard && <ResultRow label="Wildcard" copy={n.wildcard}>{n.wildcard}</ResultRow>}
          {n.broadcast && <ResultRow label="Broadcast" copy={n.broadcast}>{n.broadcast}</ResultRow>}
          <ResultRow label="First host" copy={n.firstHost}>{n.firstHost}</ResultRow>
          <ResultRow label="Last host" copy={n.lastHost}>{n.lastHost}</ResultRow>
          <ResultRow label="Total addresses" copy={n.totalAddresses}>{n.totalAddresses}</ResultRow>
          <ResultRow label="Usable hosts" copy={n.usableHosts}>{n.usableHosts}</ResultRow>
          <ResultRow label="Private / local">{n.isPrivate ? "yes" : "no"}</ResultRow>
        </dl>
      )}
      {member !== undefined && (
        <p className={member === true ? "status" : "status status-bad"} role="status">
          {member === null ? "Cannot compare: invalid IP or different IP version" : member ? `${state.check.trim()} is inside this block` : `${state.check.trim()} is outside this block`}
        </p>
      )}
      {split && !split.ok && <ErrorDisplay error={split.error} />}
      {split && split.ok && (
        <section aria-label="Subnets">
          <p className="status" role="status">
            {split.total} subnet{split.total === "1" ? "" : "s"}
            {BigInt(split.total) > BigInt(split.subnets.length) ? `, showing the first ${split.subnets.length}` : ""}
          </p>
          <pre>{split.subnets.join("\n")}</pre>
        </section>
      )}
    </div>
  );
}

function ConvertView({ state, update }: { state: State; update: (p: Partial<State>) => void }) {
  const result = useMemo(() => convertIp(state.ip), [state.ip]);
  return (
    <div>
      <div className="toolbar">
        <label>
          IP or integer{" "}
          <input value={state.ip} onChange={(e) => update({ ip: e.target.value })} placeholder="192.168.0.1, 3232235521, 0xC0A80001 or ::1" spellCheck={false} />
        </label>
        <ShareButton toolId={TOOL_ID} state={state} />
      </div>
      {!result.ok && state.ip.trim() && <ErrorDisplay error={result.error} />}
      {result.ok && (
        <dl className="result-list">
          <ResultRow label="Version" copy={`IPv${result.value.version}`}>{`IPv${result.value.version}`}</ResultRow>
          <ResultRow label="Address" copy={result.value.standard}>{result.value.standard}</ResultRow>
          {result.value.expanded && <ResultRow label="Expanded" copy={result.value.expanded}>{result.value.expanded}</ResultRow>}
          <ResultRow label="Decimal" copy={result.value.decimal}>{result.value.decimal}</ResultRow>
          <ResultRow label="Hex" copy={result.value.hex}>{result.value.hex}</ResultRow>
          <ResultRow label="Binary" copy={result.value.binary}>{result.value.binary}</ResultRow>
        </dl>
      )}
    </div>
  );
}

export default function CidrCalculatorTool() {
  const [state, setState] = useToolState<State>(TOOL_ID, DEFAULTS);
  const update = (patch: Partial<State>) => setState((s) => ({ ...s, ...patch }));
  return (
    <div>
      <div className="toolbar">
        <SegmentedControl
          aria-label="Mode"
          value={state.mode}
          onChange={(mode) => update({ mode })}
          options={[
            { value: "subnet", label: "Subnet calculator" },
            { value: "convert", label: "IP ↔ integer / IPv6" },
          ]}
        />
      </div>
      {state.mode === "subnet" ? <SubnetView state={state} update={update} /> : <ConvertView state={state} update={update} />}
    </div>
  );
}
