import type { ReactElement, ReactNode } from "react";
import { PagerLink } from "@/components/pager-link";

interface PageReviewBarProps {
  previousHref: string | null;
  nextHref: string | null;
  children: ReactNode;
}

/*
 * Review bar: page-to-page movement, always in reach. From lg it pins to the
 * top; its 69px height (44px buttons, 24px padding, 1px rule) sets the sticky
 * offset of the page image below: 69 + 24px gap = 93px. Under lg it pins to
 * the bottom edge. On short landscape screens the bar lets go.
 */
const BAR =
  "sticky bottom-0 z-10 order-last flex flex-wrap items-center gap-x-2 gap-y-2 border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 short:static lg:bottom-auto lg:top-0 lg:order-first lg:gap-x-3 lg:border-b lg:border-t-0 lg:pb-3";

export const PageReviewBar = ({
  previousHref,
  nextHref,
  children,
}: PageReviewBarProps): ReactElement => (
  <div className={BAR}>
    <nav aria-label="Pages of this book" className="flex gap-2">
      <PagerLink href={previousHref} direction="previous" />
      <PagerLink href={nextHref} direction="next" />
    </nav>
    {children}
  </div>
);
