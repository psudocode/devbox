import type { ReactNode } from "react";
import { CopyButton } from "./CopyButton";

interface Props {
  label: string;
  children: ReactNode;
  copy?: string;
  className?: string;
}

/** Definition list row displaying a code value with an optional copy button. */
export function ResultRow({ label, children, copy, className }: Props) {
  return (
    <div className={`result-row${className ? ` ${className}` : ""}`}>
      <dt>{label}</dt>
      <dd>
        <code>{children}</code>
        {copy !== undefined && <CopyButton text={copy} />}
      </dd>
    </div>
  );
}
