"use client";

import { Button, buttonClasses } from "@oku/ui";
import Link from "next/link";
import type { ReactElement } from "react";
import { useId, useState } from "react";
import { HelpMark } from "@/components/help-mark";
import {
  CheckIcon,
  CopyIcon,
  ExternalLinkIcon,
} from "@/components/lessons/lesson-icons";
import { QrMatrix } from "@/components/lessons/qr-matrix";

interface QuizShareCardProps {
  title: string;
  description: string;
  /** Optional mono line under the description (lesson title, question count…). */
  meta?: string;
  /** App-relative path students open, e.g. `/play/ABC123`. */
  path: string;
  copyLabel: string;
  openLabel: string;
}

export const QuizShareCard = ({
  title,
  description,
  meta,
  path,
  copyLabel,
  openLabel,
}: QuizShareCardProps): ReactElement => {
  const hintId = useId();
  const [copied, setCopied] = useState(false);

  const copyShareLink = async (): Promise<void> => {
    const url =
      typeof window !== "undefined" ? `${window.location.origin}${path}` : path;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="grid items-center gap-5 rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:grid-cols-[minmax(0,1fr)_auto]">
      <div>
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-lg font-semibold">{title}</h3>
          <HelpMark label={title} tooltipId={hintId} align="end">
            {description}
          </HelpMark>
        </div>
        {meta ? (
          <p className="mt-1 font-[family-name:var(--font-mono)] text-xs text-[var(--text-secondary)]">
            {meta}
          </p>
        ) : null}
        <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
          <code className="max-w-full break-all rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 font-[family-name:var(--font-mono)] text-sm font-medium">
            {path}
          </code>
          <Button
            variant="secondary"
            className="w-full sm:w-auto"
            onClick={() => void copyShareLink()}
          >
            {copied ? <CheckIcon /> : <CopyIcon />}
            {copied ? "Copied link" : copyLabel}
          </Button>
          <Link
            href={path}
            target="_blank"
            rel="noopener noreferrer"
            className={`${buttonClasses({ variant: "primary" })} w-full justify-center sm:w-auto`}
          >
            <ExternalLinkIcon />
            {openLabel}
            <span className="sr-only">, opens in a new tab</span>
          </Link>
        </div>
      </div>
      <QrMatrix value={path} sizeClass="size-28" />
    </div>
  );
};
