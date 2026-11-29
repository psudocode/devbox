// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it } from "vitest";
import { ResultRow } from "./ResultRow";
import { SegmentedControl } from "./SegmentedControl";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("ui components", () => {
  it("renders ResultRow with label, code children and optional copy button", () => {
    const container = document.createElement("div");
    const root = createRoot(container);
    act(() => {
      root.render(
        <dl>
          <ResultRow label="Test Label" copy="copied-value">
            child-value
          </ResultRow>
        </dl>,
      );
    });

    const row = container.querySelector(".result-row");
    expect(row).not.toBeNull();
    expect(row?.querySelector("dt")?.textContent).toBe("Test Label");
    expect(row?.querySelector("dd code")?.textContent).toBe("child-value");
    expect(row?.querySelector("button")?.textContent).toContain("Copy");
    act(() => {
      root.unmount();
    });
  });

  it("renders SegmentedControl and handles changes", () => {
    const container = document.createElement("div");
    const root = createRoot(container);
    let selected = "a";

    act(() => {
      root.render(
        <SegmentedControl
          aria-label="Test Group"
          value={selected}
          onChange={(v) => {
            selected = v;
          }}
          options={[
            { value: "a", label: "Alpha" },
            { value: "b", label: "Beta" },
          ]}
        />,
      );
    });

    const buttons = container.querySelectorAll("button");
    expect(buttons).toHaveLength(2);
    expect(buttons[0].getAttribute("aria-pressed")).toBe("true");
    expect(buttons[1].getAttribute("aria-pressed")).toBe("false");
    expect(buttons[0].textContent).toBe("Alpha");

    act(() => {
      buttons[1].click();
    });
    expect(selected).toBe("b");
    act(() => {
      root.unmount();
    });
  });
});
