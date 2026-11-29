import { useCallback, useEffect, useRef, useState } from "react";
import { parseHash } from "./router";
import { COMPRESSED_PREFIX, decodeStateCompact, hasSameShape, resolveInitialState, saveToolState } from "./toolState";

function safeLocalStorage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

/**
 * State for a tool that survives reloads (localStorage) and can be shared via the URL hash.
 * Initial value: shared URL state > last saved input > `defaultValue`.
 * `defaultValue` should be a stable constant; its shape is used to validate stored/shared data.
 */
export function useToolState<T>(toolId: string, defaultValue: T): [T, (value: T | ((prev: T) => T)) => void] {
  const defaults = useRef(defaultValue);
  const sharedRef = useRef<string | undefined>(undefined);
  const [state, setState] = useState<T>(() => {
    const route = parseHash(window.location.hash);
    const shared = route.name === "tool" && route.toolId === toolId ? route.state : undefined;
    sharedRef.current = shared;
    return resolveInitialState(toolId, defaults.current, shared, safeLocalStorage());
  });

  // Compressed share links are inflated asynchronously, then replace the initial state once.
  useEffect(() => {
    const shared = sharedRef.current;
    if (!shared?.startsWith(COMPRESSED_PREFIX)) return;
    let cancelled = false;
    void decodeStateCompact(shared).then((value) => {
      if (!cancelled && value !== undefined && hasSameShape(value, defaults.current)) setState(value as T);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Debounced save so typing in a large textarea doesn't hammer localStorage.
  useEffect(() => {
    const timer = window.setTimeout(() => saveToolState(safeLocalStorage(), toolId, state), 300);
    return () => window.clearTimeout(timer);
  }, [toolId, state]);

  const set = useCallback((value: T | ((prev: T) => T)) => setState(value), []);
  return [state, set];
}
