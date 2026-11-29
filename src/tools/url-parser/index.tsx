import { useEffect, useMemo, useRef, useState } from "react";
import { CopyButton, ErrorDisplay, ResultRow, SendToMenu, ShareButton, TextPane } from "../../components/ui";
import { usePipelineInput } from "../../lib/usePipeline";
import { useToolState } from "../../lib/useToolState";
import {
  buildQueryString,
  jsonToQueryParams,
  makeParamId,
  parseQueryString,
  parseUrl,
  queryParamsToJson,
  reconstructUrl,
  type QueryParam,
} from "./logic";

export const TOOL_ID = "url-parser";

interface State {
  input: string;
  activeTab: "builder" | "json";
}

const SAMPLE_URL =
  "https://api.github.com/repos/psudocode/devbox/issues?state=open&sort=created&direction=desc&page=1#top";

const DEFAULTS: State = {
  input: SAMPLE_URL,
  activeTab: "builder",
};

export default function UrlParserTool() {
  const [state, setState] = useToolState<State>(TOOL_ID, DEFAULTS);
  const update = (patch: Partial<State>) => setState((s) => ({ ...s, ...patch }));
  usePipelineInput(TOOL_ID, (text) => update({ input: text }));

  const parsed = useMemo(() => parseUrl(state.input), [state.input]);

  // Local state for query params to allow editing without immediate desync
  const [params, setParams] = useState<QueryParam[]>(parsed.queryParams);

  // Track URLs generated internally by builder actions so external edits sync without clobbering disabled params
  const lastGeneratedUrlRef = useRef<string | null>(null);

  // Sync params when input changes from external edit (e.g. typing directly in URL pane, pipeline, sample)
  useEffect(() => {
    if (state.input === lastGeneratedUrlRef.current) {
      return;
    }
    lastGeneratedUrlRef.current = null;
    setParams(parsed.queryParams);
  }, [state.input, parsed.queryParams]);

  const [jsonText, setJsonText] = useState<string>("");
  const [jsonError, setJsonError] = useState<string | null>(null);

  // Update json text whenever params change
  useEffect(() => {
    setJsonText(queryParamsToJson(params));
    setJsonError(null);
  }, [params]);

  const handleParamChange = (id: string, patch: Partial<QueryParam>) => {
    const next = params.map((p) => (p.id === id ? { ...p, ...patch } : p));
    setParams(next);
    const newUrl = reconstructUrl(parsed, next);
    lastGeneratedUrlRef.current = newUrl;
    update({ input: newUrl });
  };

  const handleAddParam = () => {
    const next = [...params, { id: makeParamId(), key: "", value: "", enabled: true }];
    setParams(next);
  };

  const handleRemoveParam = (id: string) => {
    const next = params.filter((p) => p.id !== id);
    setParams(next);
    const newUrl = reconstructUrl(parsed, next);
    lastGeneratedUrlRef.current = newUrl;
    update({ input: newUrl });
  };

  const handleClearParams = () => {
    setParams([]);
    const newUrl = reconstructUrl(parsed, []);
    lastGeneratedUrlRef.current = newUrl;
    update({ input: newUrl });
  };

  const handleApplyJson = () => {
    const res = jsonToQueryParams(jsonText);
    if (res.error) {
      setJsonError(res.error);
      return;
    }
    setJsonError(null);
    setParams(res.params);
    const newUrl = reconstructUrl(parsed, res.params);
    lastGeneratedUrlRef.current = newUrl;
    update({ input: newUrl });
  };

  return (
    <div>
      <div className="toolbar">
        <div className="segmented">
          <button
            type="button"
            className={state.activeTab === "builder" ? "btn-primary" : "btn-subtle"}
            onClick={() => update({ activeTab: "builder" })}
          >
            Components & Query Params
          </button>
          <button
            type="button"
            className={state.activeTab === "json" ? "btn-primary" : "btn-subtle"}
            onClick={() => update({ activeTab: "json" })}
          >
            Query String ↔ JSON
          </button>
        </div>
        <ShareButton toolId={TOOL_ID} state={state} />
        <button
          type="button"
          className="btn-small"
          onClick={() => {
            lastGeneratedUrlRef.current = null;
            update({ input: SAMPLE_URL });
          }}
        >
          Sample
        </button>
        <button
          type="button"
          className="btn-small"
          onClick={() => {
            lastGeneratedUrlRef.current = null;
            update({ input: "" });
          }}
          disabled={!state.input}
        >
          Clear
        </button>
      </div>

      <div style={{ marginBottom: "1rem" }}>
        <TextPane
          label="URL / Query String"
          value={state.input}
          onChange={(input) => update({ input })}
          placeholder="https://example.com/api/v1/search?q=test&page=1#heading"
          rows={3}
          actions={<SendToMenu fromToolId={TOOL_ID} value={state.input} />}
        />
      </div>

      {!parsed.valid && <ErrorDisplay error={parsed.error || "Invalid URL syntax"} />}

      {parsed.valid && state.activeTab === "builder" && (
        <div style={{ display: "grid", gap: "1.5rem" }}>
          {/* Components card */}
          {state.input && !parsed.isRelative && (
            <div className="card" style={{ padding: "1rem" }}>
              <h3 style={{ margin: "0 0 0.75rem 0", fontSize: "0.95rem" }}>URL Breakdown</h3>
              <dl style={{ display: "grid", gap: "0.4rem", margin: 0 }}>
                {parsed.protocol && <ResultRow label="Protocol" copy={parsed.protocol}>{parsed.protocol}</ResultRow>}
                {parsed.origin && <ResultRow label="Origin" copy={parsed.origin}>{parsed.origin}</ResultRow>}
                {parsed.host && <ResultRow label="Host" copy={parsed.host}>{parsed.host}</ResultRow>}
                {parsed.hostname && <ResultRow label="Hostname" copy={parsed.hostname}>{parsed.hostname}</ResultRow>}
                {parsed.port && <ResultRow label="Port" copy={parsed.port}>{parsed.port}</ResultRow>}
                {parsed.pathname && <ResultRow label="Pathname" copy={parsed.pathname}>{parsed.pathname}</ResultRow>}
                {(parsed.username || parsed.password) && (
                  <ResultRow label="Auth" copy={`${parsed.username}:${parsed.password}`}>
                    {parsed.username} {parsed.password ? ": ••••••••" : ""}
                  </ResultRow>
                )}
                {parsed.hash && <ResultRow label="Hash" copy={parsed.hash}>{parsed.hash}</ResultRow>}
              </dl>
            </div>
          )}

          {/* Query Params Builder */}
          <div className="card" style={{ padding: "1rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
              <h3 style={{ margin: 0, fontSize: "0.95rem" }}>
                Query Parameters ({params.filter((p) => p.enabled && p.key).length} active)
              </h3>
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <button type="button" className="btn-small" onClick={handleAddParam}>
                  + Add Param
                </button>
                <button
                  type="button"
                  className="btn-small"
                  onClick={handleClearParams}
                  disabled={params.length === 0}
                >
                  Clear All
                </button>
              </div>
            </div>

            {params.length === 0 ? (
              <p className="muted" style={{ margin: "0.5rem 0" }}>
                No query parameters found. Click "+ Add Param" to add one.
              </p>
            ) : (
              <div style={{ display: "grid", gap: "0.5rem" }}>
                {params.map((param) => (
                  <div
                    key={param.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "0.5rem",
                      background: "var(--colorNeutralBackground2)",
                      padding: "0.35rem 0.5rem",
                      borderRadius: "var(--borderRadiusMedium)",
                      border: "1px solid var(--colorNeutralStroke2)",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={param.enabled}
                      aria-label={param.key ? `Enable parameter ${param.key}` : "Enable parameter"}
                      title="Enable / disable parameter"
                      onChange={(e) => handleParamChange(param.id, { enabled: e.target.checked })}
                    />
                    <input
                      type="text"
                      placeholder="Key"
                      aria-label="Parameter key"
                      value={param.key}
                      style={{
                        flex: 1,
                        padding: "0.3rem 0.5rem",
                        fontFamily: "monospace",
                        fontSize: "0.85rem",
                        opacity: param.enabled ? 1 : 0.6,
                      }}
                      onChange={(e) => handleParamChange(param.id, { key: e.target.value })}
                    />
                    <span className="muted" aria-hidden="true">=</span>
                    <input
                      type="text"
                      placeholder="Value"
                      aria-label="Parameter value"
                      value={param.value}
                      style={{
                        flex: 2,
                        padding: "0.3rem 0.5rem",
                        fontFamily: "monospace",
                        fontSize: "0.85rem",
                        opacity: param.enabled ? 1 : 0.6,
                      }}
                      onChange={(e) => handleParamChange(param.id, { value: e.target.value })}
                    />
                    <CopyButton text={`${param.key}=${param.value}`} />
                    <button
                      type="button"
                      className="btn-subtle"
                      style={{ padding: "0.2rem 0.5rem", color: "var(--colorPaletteRedForeground1)" }}
                      aria-label={param.key ? `Remove parameter ${param.key}` : "Remove parameter"}
                      title="Remove parameter"
                      onClick={() => handleRemoveParam(param.id)}
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {parsed.valid && state.activeTab === "json" && (
        <div style={{ display: "grid", gap: "1rem" }}>
          {jsonError && <ErrorDisplay error={jsonError} />}
          <div className="panes">
            <TextPane
              label="Query String"
              value={buildQueryString(params, false)}
              onChange={(val) => {
                const nextParams = parseQueryString(val);
                setParams(nextParams);
                const newUrl = reconstructUrl(parsed, nextParams);
                lastGeneratedUrlRef.current = newUrl;
                update({ input: newUrl });
              }}
              placeholder="key1=val1&key2=val2"
            />
            <div>
              <TextPane
                label="JSON Representation"
                value={jsonText}
                onChange={(val) => setJsonText(val)}
                placeholder='{\n  "key": "value"\n}'
                actions={
                  <button type="button" className="btn-small" onClick={handleApplyJson}>
                    Apply to URL
                  </button>
                }
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
