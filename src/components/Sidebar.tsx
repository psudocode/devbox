import { useState } from "react";
import { Button } from "@fluentui/react-components";
import { Database16Regular, Search16Regular, Toolbox20Regular } from "@fluentui/react-icons";
import { HOME_HASH, toolHash } from "../lib/router";
import { DataPanel } from "./DataPanel";
import { ThemeToggle } from "./ThemeToggle";
import { useFavorites, useRecent } from "../lib/useUserLists";
import { registry } from "../tools/registry";

export function Sidebar({
  activeToolId,
  onSearch,
}: {
  activeToolId: string | null;
  onSearch: () => void;
}) {
  const [dataOpen, setDataOpen] = useState(false);
  const groups = registry.byCategory();
  const { favorites } = useFavorites();
  const recent = useRecent().slice(0, 5);
  const quickLists = [
    { title: "Favorites", ids: favorites },
    { title: "Recent", ids: recent },
  ];
  return (
    <nav className="sidebar" aria-label="Tools">
      <a className="sidebar-brand" href={HOME_HASH}>
        <Toolbox20Regular />
        <span>DevBox</span>
      </a>
      <Button
        appearance="outline"
        size="small"
        icon={<Search16Regular />}
        className="sidebar-search"
        onClick={onSearch}
      >
        <span>Search tools…</span>
        <kbd>Ctrl K</kbd>
      </Button>
      {quickLists.map(
        (list) =>
          list.ids.length > 0 && (
            <section key={list.title}>
              <h2 className="sidebar-heading">{list.title}</h2>
              <ul>
                {list.ids.map((id) => (
                  <li key={id}>
                    <a href={toolHash(id)}>{registry.get(id)?.name}</a>
                  </li>
                ))}
              </ul>
            </section>
          ),
      )}
      {groups.length === 0 && <p className="muted small">No tools yet.</p>}
      {groups.map((group) => (
        <section key={group.category}>
          <h2 className="sidebar-heading">{group.category}</h2>
          <ul>
            {group.tools.map((tool) => (
              <li key={tool.id}>
                <a
                  href={toolHash(tool.id)}
                  aria-current={tool.id === activeToolId ? "page" : undefined}
                >
                  {tool.name}
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <Button
        appearance="subtle"
        size="small"
        icon={<Database16Regular />}
        className="data-toggle"
        aria-expanded={dataOpen}
        onClick={() => setDataOpen((open) => !open)}
      >
        Data &amp; backup
      </Button>
      {dataOpen && <DataPanel />}
      <ThemeToggle />
    </nav>
  );
}
