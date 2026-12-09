import React from "react";
import { AbsoluteFill } from "remotion";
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

/** Full-frame layer padded to the safe zone. Put slide content inside. */
export const SafeArea: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({
  children,
  style,
}) => {
  const safe = useSafeZone();
  return (
    <AbsoluteFill
      style={{
        padding: `${safe.top}px ${safe.right}px ${safe.bottom}px ${safe.left}px`,
        ...style,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};
