"use client";

import {
  Button,
  Card,
  ChevronLeftIcon,
  ChevronRightIcon,
  Notice,
  StatusPill,
  buttonClasses,
} from "@oku/ui";
import Link from "next/link";
import { useParams } from "next/navigation";
import type { UnitBlock } from "@oku/shared-types";
import type { ReactElement } from "react";
import { useEffect, useState } from "react";
import { AdminGate } from "@/components/admin-gate";
import { UnitBody } from "@/components/unit-body";
import { unitHref, unitRangeLabel, useBookOutline } from "@/lib/book-outline";
import { useBookDetail } from "@/lib/use-book-detail";

interface UnitReading {
  header: {
    level: number;
    title: string;
    pageStart: number;
    pageEnd: number;
  };
  body: UnitBlock[];
}

const BACK =
  "inline-flex items-center gap-1 text-sm text-[var(--text-secondary)] hover:text-[var(--accent-ink)] coarse:min-h-[44px]";

const TITLE_CLASS = [
  "",
  "text-3xl font-bold",
  "text-2xl font-bold",
  "text-xl font-semibold",
  "text-lg font-semibold",
  "text-base font-semibold",
  "text-sm font-semibold",
];

const UnitTitle = ({
  level,
  title,
}: {
  level: number;
  title: string;
}): ReactElement => {
  const tag = Math.min(6, Math.max(1, level));
  const className = `mt-2 tracking-tight coarse:mt-0 ${TITLE_CLASS[tag] ?? TITLE_CLASS[2]}`;
  if (tag === 1) return <h1 className={className}>{title}</h1>;
  if (tag === 2) return <h2 className={className}>{title}</h2>;
  if (tag === 3) return <h3 className={className}>{title}</h3>;
  if (tag === 4) return <h4 className={className}>{title}</h4>;
  if (tag === 5) return <h5 className={className}>{title}</h5>;
  return <h6 className={className}>{title}</h6>;
};

/*
 * One unit, as it reads: its header above, its body below. The same header
 * is the unit's row in the contents on the left.
 */
const UnitRoute = (): ReactElement => {
  const params = useParams<{ bookId: string; unitNumber: string }>();
  const bookId = params.bookId;
  const index = Number(params.unitNumber) - 1;
  const { data, failed, refresh } = useBookDetail(bookId);
  const outline = useBookOutline(data);
  const unit = outline?.units[index] ?? null;
  const [body, setBody] = useState<UnitBlock[] | null>(null);
  const [bodyFailed, setBodyFailed] = useState(false);
  const [bodyAttempt, setBodyAttempt] = useState(0);
  const ready = unit !== null && body !== null;

  useEffect(() => {
    if (!unit) {
      return undefined;
    }
    let active = true;
    setBody(null);
    setBodyFailed(false);
    const load = async (): Promise<void> => {
      try {
        const response = await fetch(
          `/api/admin/books/${bookId}/units/${index + 1}`,
        );
        if (!active) {
          return;
        }
        if (!response.ok) {
          setBodyFailed(true);
          return;
        }
        const json = (await response.json()) as { unit?: UnitReading };
        setBody(json.unit?.body ?? []);
      } catch {
        if (active) {
          setBodyFailed(true);
        }
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [bookId, index, unit, bodyAttempt]);

  // The body arrives after the first paint, so "open page 42" has to be honoured here.
  useEffect(() => {
    if (!ready) {
      return undefined;
    }
    const scrollToHash = (): void => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (id) {
        document.getElementById(id)?.scrollIntoView({ block: "start" });
      }
    };
    scrollToHash();
    window.addEventListener("hashchange", scrollToHash);
    return () => window.removeEventListener("hashchange", scrollToHash);
  }, [ready, index]);

  const bookHref = `/admin/library/${bookId}`;
  const previous = outline?.units[index - 1] ?? null;
  const next = outline?.units[index + 1] ?? null;

  return (
    <AdminGate>
      {!data || !outline ? (
        failed ? (
          <div className="flex flex-col items-start gap-3">
            <Notice tone="error">Failed to load book</Notice>
            <Button variant="ghost" onClick={() => void refresh()}>
              Try again
            </Button>
          </div>
        ) : (
          <p className="text-[var(--text-secondary)]">Loading unit…</p>
        )
      ) : !unit ? (
        <div>
          <Link href={bookHref} className={BACK}>
            <ChevronLeftIcon />
            {data.book.title}
          </Link>
          <p className="mt-4 text-[var(--text-secondary)]">
            This book has no unit {params.unitNumber}.
          </p>
        </div>
      ) : (
        <div>
          <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <Link href={bookHref} className={BACK}>
                <ChevronLeftIcon />
                {data.book.title}
              </Link>
              <UnitTitle level={unit.header.level} title={unit.header.title} />
              <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                <span>
                  Unit {index + 1} of {outline.units.length}
                </span>
                <span>
                  {unitRangeLabel(outline, unit.header)}
                </span>
                <StatusPill
                  status={data.book.status}
                  label={
                    data.book.status === "published" ? "published" : "not published"
                  }
                />
              </p>
            </div>
            <Link
              href={`/lessons?bookId=${bookId}&unit=${index + 1}`}
              className={buttonClasses({ variant: "secondary", size: "sm" })}
            >
              Create lesson
            </Link>
          </header>

          <Card padded={false} className="px-4 py-2 sm:px-10 sm:py-6">
            <article lang={data.book.language}>
              {bodyFailed ? (
                <div className="flex flex-col items-start gap-3 py-4">
                  <p className="text-sm text-[var(--text-secondary)]">
                    This unit could not be loaded.
                  </p>
                  <Button
                    variant="ghost"
                    onClick={() => setBodyAttempt((value) => value + 1)}
                  >
                    Try again
                  </Button>
                </div>
              ) : !body ? (
                <p className="py-4 text-sm text-[var(--text-secondary)]">
                  Loading unit…
                </p>
              ) : body.some((block) => block.type !== "page_anchor") ? (
                <UnitBody
                  body={body}
                  headingLevel={unit.header.level}
                  pageHref={(pageNumber) => `${bookHref}/pages/${pageNumber}`}
                />
              ) : (
                <p className="py-4 text-sm text-[var(--text-secondary)]">
                  This unit has no content yet.
                </p>
              )}
            </article>
          </Card>

          <nav
            aria-label="Units"
            className="mt-6 flex flex-wrap items-stretch justify-between gap-3"
          >
            {previous ? (
              <Link
                href={unitHref(bookId, index - 1)}
                className={buttonClasses({
                  variant: "ghost",
                  className: "max-w-full justify-start text-left",
                })}
              >
                <ChevronLeftIcon className="shrink-0" />
                <span className="line-clamp-1">{previous.header.title}</span>
              </Link>
            ) : (
              <span />
            )}
            {next ? (
              <Link
                href={unitHref(bookId, index + 1)}
                className={buttonClasses({
                  variant: "ghost",
                  className: "max-w-full justify-end text-right",
                })}
              >
                <span className="line-clamp-1">{next.header.title}</span>
                <ChevronRightIcon className="shrink-0" />
              </Link>
            ) : null}
          </nav>
        </div>
      )}
    </AdminGate>
  );
};

export default UnitRoute;
