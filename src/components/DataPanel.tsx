import { useRef, useState } from "react";
import { Button } from "@fluentui/react-components";
import { ArrowDownload16Regular, ArrowUpload16Regular, Delete16Regular } from "@fluentui/react-icons";
import { reloadPage } from "../lib/reload";
import { applyBackup, clearAllLocalData, createBackup, parseBackup } from "../lib/backup";

type Status = { kind: "info" | "error"; text: string } | null;

function safeLocalStorage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

function download(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * Export/import favorites + theme and wipe everything DevBox stores locally.
 * Stores hold their data in memory, so after a change the page reloads to pick it up.
 */
export function DataPanel() {
  const fileInput = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<Status>(null);
  const [confirmingClear, setConfirmingClear] = useState(false);

  const onExport = () => {
    const storage = safeLocalStorage();
    if (!storage) return setStatus({ kind: "error", text: "Local storage is unavailable." });
    const backup = createBackup(storage);
    download(`devbox-backup-${backup.exportedAt.slice(0, 10)}.json`, JSON.stringify(backup, null, 2));
    setStatus({ kind: "info", text: "Backup downloaded." });
  };

  const onImport = async (file: File | undefined) => {
    if (!file) return;
    const storage = safeLocalStorage();
    if (!storage) return setStatus({ kind: "error", text: "Local storage is unavailable." });
    const result = parseBackup(await file.text());
    if (!result.ok) return setStatus({ kind: "error", text: result.error });
    applyBackup(storage, result.backup);
    setStatus({ kind: "info", text: "Backup imported. Reloading…" });
    reloadPage();
  };

  const onClear = () => {
    if (!confirmingClear) return setConfirmingClear(true);
    const storage = safeLocalStorage();
    if (!storage) return setStatus({ kind: "error", text: "Local storage is unavailable." });
    clearAllLocalData(storage);
    setConfirmingClear(false);
    setStatus({ kind: "info", text: "All local data cleared. Reloading…" });
    reloadPage();
  };

  return (
    <div className="data-panel" role="group" aria-label="Data and backup">
      <p className="muted small">Favorites and theme can be exported. Saved tool inputs are never exported.</p>
      <Button size="small" appearance="subtle" icon={<ArrowDownload16Regular />} onClick={onExport}>
        Export settings
      </Button>
      <Button size="small" appearance="subtle" icon={<ArrowUpload16Regular />} onClick={() => fileInput.current?.click()}>
        Import settings
      </Button>
      <input
        ref={fileInput}
        type="file"
        accept="application/json,.json"
        hidden
        aria-label="Import settings file"
        onChange={(e) => {
          void onImport(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <Button size="small" appearance="subtle" icon={<Delete16Regular />} onClick={onClear}>
        {confirmingClear ? "Click again to erase everything" : "Clear all local data"}
      </Button>
      {confirmingClear && (
        <Button size="small" appearance="transparent" onClick={() => setConfirmingClear(false)}>
          Cancel
        </Button>
      )}
      <p className="muted small" role="status">
        {status?.text}
      </p>
    </div>
  );
}
