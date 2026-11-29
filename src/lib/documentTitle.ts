import { useEffect } from "react";
import type { Route } from "./router";

export const APP_NAME = "DevBox";
export const HOME_TITLE = `${APP_NAME} – developer tools in your browser`;

/** Tab title for a route. `toolName` resolves a tool id to its display name (undefined = unknown tool). */
export function documentTitle(route: Route, toolName: (id: string) => string | undefined): string {
  if (route.name === "home") return HOME_TITLE;
  const name = toolName(route.toolId);
  return `${name ?? "Tool not found"} · ${APP_NAME}`;
}

/** Keeps `document.title` in sync with the current route. */
export function useDocumentTitle(title: string): void {
  useEffect(() => {
    document.title = title;
  }, [title]);
}
