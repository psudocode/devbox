import { useState } from "react";
import { Button } from "@fluentui/react-components";
import { Share16Regular } from "@fluentui/react-icons";
import { copyText } from "../../lib/clipboard";
import { toolHash } from "../../lib/router";
import { MAX_SHARE_STATE_LENGTH, encodeStateCompact } from "../../lib/toolState";

interface Props {
  toolId: string;
  /** The tool state to embed in the link (JSON-serializable). */
  state: unknown;
}

/** Copies a link that reopens this tool with the current state. Everything stays in the URL hash (never sent to a server). */
export function ShareButton({ toolId, state }: Props) {
  const [message, setMessage] = useState<string | null>(null);

  const onClick = async () => {
    const encoded = await encodeStateCompact(state);
    if (encoded.length > MAX_SHARE_STATE_LENGTH) {
      setMessage("Too much data to share as a link.");
      return;
    }
    const url = `${window.location.origin}${window.location.pathname}${toolHash(toolId, encoded)}`;
    setMessage((await copyText(url)) ? "Link copied!" : "Could not copy link");
    window.setTimeout(() => setMessage(null), 2000);
  };

  return (
    <Button size="small" appearance="subtle" icon={<Share16Regular />} onClick={onClick}>
      {message ?? "Share link"}
    </Button>
  );
}
