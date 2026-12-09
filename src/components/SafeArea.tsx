import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AbsoluteFill, continueRender, delayRender } from "remotion";
import { useCanvasSize } from "../lib/canvas";
import { safeZones } from "../brand/tokens";

/** Safe zone of the current composition (reel if taller than 1.5:1, else carousel). */
export const useSafeZone = () => {
  const { width, height } = useCanvasSize();
  return height / width > 1.5 ? safeZones.reel : safeZones.carousel;
};

/** Width available for text inside the safe zone. */
export const useContentWidth = (): number => {
  const { width } = useCanvasSize();
  const safe = useSafeZone();
  return width - safe.left - safe.right;
};

export class SlideOverflowError extends Error {
  constructor(px: number, text: string) {
    super(
      `Slide content overflows the safe area by ${px}px (slide starting "${text}"). ` +
        "Shorten the text (body, fact values, headline) or drop an optional element. Never work around the limit.",
    );
    this.name = "SlideOverflowError";
  }
}

/**
 * Full-frame layer padded to the safe zone. Put slide content inside.
 *
 * Overflow guard: direct children don't shrink (fixed gaps keep their size;
 * only flex spacers absorb space), and if the content runs past the bottom of
 * the safe zone the render fails with SlideOverflowError instead of squeezing.
 */
export const SafeArea: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({
  children,
  style,
}) => {
  const safe = useSafeZone();
  const ref = useRef<HTMLDivElement>(null);
  // Hold the frame until the content has been measured at its real size once.
  const [handle] = useState(() => delayRender("SafeArea: overflow check"));
  const measured = useRef(false);
  const [, setLayoutTick] = useState(0);

  // The composition may not be sized on the first layout pass: re-check on resize.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setLayoutTick((t) => t + 1));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(
    () => () => {
      if (!measured.current) continueRender(handle);
    },
    [handle],
  );

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Not laid out yet (0×0 container): wait for the resize observer.
    if (el.clientWidth <= safe.left + safe.right + 1 || el.clientHeight <= safe.top + safe.bottom + 1) return;
    const limit = el.clientHeight - safe.bottom;
    let bottom = 0;
    for (const child of Array.from(el.children) as HTMLElement[]) {
      if (child.tagName === "STYLE") continue;
      // offsetTop/offsetHeight are layout values: entrance transforms don't count.
      bottom = Math.max(bottom, child.offsetTop + child.offsetHeight);
    }
    if (bottom > limit + 1) {
      const text = (Array.from(el.children) as HTMLElement[])
        .filter((c) => c.tagName !== "STYLE")
        .map((c) => c.textContent ?? "")
        .join(" ")
        .trim()
        .slice(0, 50);
      throw new SlideOverflowError(Math.round(bottom - limit), text);
    }
    if (!measured.current) {
      measured.current = true;
      continueRender(handle);
    }
  });

  return (
    <AbsoluteFill
      ref={ref}
      className="tvr-safe-area"
      style={{
        padding: `${safe.top}px ${safe.right}px ${safe.bottom}px ${safe.left}px`,
        ...style,
      }}
    >
      <style>{`.tvr-safe-area > * { flex-shrink: 0; }`}</style>
      {children}
    </AbsoluteFill>
  );
};
