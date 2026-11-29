import type { ReactElement } from "react";
import type { MaterialPlayback } from "@/lib/materials";
import type { InteractiveSlide } from "@/lib/slides";

export interface MaterialFrameProps {
  slide: InteractiveSlide;
  playback?: MaterialPlayback;
  /** Live iframe. Posters are used for thumbnails and print. */
  live?: boolean;
}

const frameLabel = (
  slide: InteractiveSlide,
  playback?: MaterialPlayback,
): string => slide.title.trim() || playback?.name || "Material";

/** Poster or sandboxed bundle for one bank item on a slide. */
export const MaterialFrame = ({
  slide,
  playback,
  live = false,
}: MaterialFrameProps): ReactElement => {
  const label = frameLabel(slide, playback);
  const poster = playback?.posterUrl;
  const entry = playback?.entryUrl;

  if (live && entry) {
    const src = `${entry}?surface=slide&placement=${slide.placement}`;
    return (
      <iframe
        title={label}
        src={src}
        sandbox="allow-scripts"
        className="h-full w-full border-0 bg-[var(--bg-canvas)]"
      />
    );
  }

  if (poster) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={poster}
        alt={label}
        className="max-h-full max-w-full object-contain"
      />
    );
  }

  return (
    <div className="flex h-full w-full items-center justify-center bg-[var(--bg-canvas)] px-10 text-center">
      <p className="text-[32px] font-semibold text-[var(--text-primary)]">{label}</p>
    </div>
  );
};
