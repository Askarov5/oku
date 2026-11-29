import type { ReactElement } from "react";
import { InlineMathText } from "@/components/slides/slide-math";
import type { CompareSlide } from "@/lib/slides";

export const CompareLayout = ({
  slide,
}: {
  slide: CompareSlide;
}): ReactElement => (
  <div className="flex h-full flex-col px-[100px] py-[90px]">
    <h2 className="text-[64px] font-bold leading-[1.1] tracking-[-0.02em] text-[var(--text-primary)]">
      <InlineMathText text={slide.title} />
    </h2>
    <div className="mt-14 grid flex-1 grid-cols-2 gap-16">
      {[slide.left, slide.right].map((column, side) => (
        <div
          key={side}
          className="rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-12 py-10"
        >
          <p className="font-[family-name:var(--font-mono)] text-[28px] font-semibold uppercase tracking-wide text-[var(--accent-ink)]">
            {column.label}
          </p>
          <ul className="mt-8 space-y-6">
            {column.points.map((point, index) => (
              <li
                key={index}
                className="text-[34px] leading-[1.35] text-[var(--text-primary)]"
              >
                <InlineMathText text={point} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  </div>
);
