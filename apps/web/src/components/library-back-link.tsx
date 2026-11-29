import { ChevronLeftIcon } from "@oku/ui";
import Link from "next/link";
import type { ReactElement, ReactNode } from "react";

interface LibraryBackLinkProps {
  href: string;
  children: ReactNode;
}

/** The text link back to the library or the book. Prev/next controls stay buttons. */
export const LibraryBackLink = ({
  href,
  children,
}: LibraryBackLinkProps): ReactElement => (
  <Link
    href={href}
    className="inline-flex items-center gap-1 text-sm text-[var(--text-secondary)] hover:text-[var(--accent-ink)] coarse:min-h-[44px]"
  >
    <ChevronLeftIcon />
    {children}
  </Link>
);
