"use client";

import type { IngestionJob } from "@oku/db";
import { Button, StatusPill } from "@oku/ui";
import type { ReactElement } from "react";

interface BookIngestionJobsProps {
  jobs: IngestionJob[];
  busy: boolean;
  onRetry: (jobId: string) => void;
}

/** Jobs that are still running or that left failed pages. */
export const BookIngestionJobs = ({
  jobs,
  busy,
  onRetry,
}: BookIngestionJobsProps): ReactElement | null => {
  if (jobs.length === 0) {
    return null;
  }
  const attention = jobs
    .filter((job) => job.status !== "completed" || job.failedPages > 0)
    .sort((left, right) => left.pageStart - right.pageStart);
  const failedPageTotal = jobs.reduce((sum, job) => sum + job.failedPages, 0);
  return (
    <section className="mt-6" aria-labelledby="jobs-heading">
      <p
        id="jobs-heading"
        className="font-mono text-xs tabular-nums text-[var(--text-secondary)]"
      >
        {jobs.length} {jobs.length === 1 ? "ingestion job" : "ingestion jobs"} ·{" "}
        {failedPageTotal} failed
      </p>
      {attention.length > 0 ? (
        <ul className="mt-2 divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
          {attention.map((job) => (
            <li
              key={job.id}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3"
            >
              <p className="font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                pages {job.pageStart}–{job.pageEnd} · done {job.completedPages}/
                {job.totalPages} · failed {job.failedPages}
              </p>
              <div className="flex items-center gap-2">
                <StatusPill status={job.status} />
                {job.failedPages > 0 ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={busy}
                    onClick={() => onRetry(job.id)}
                  >
                    Retry failed
                  </Button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
};
