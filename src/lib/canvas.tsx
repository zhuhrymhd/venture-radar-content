/**
 * Canvas size context. Normally the canvas is the composition (useVideoConfig).
 * The contact sheet renders slides as thumbnails inside a bigger composition,
 * so it wraps each slide in <CanvasProvider width={1080} height={1350}> and
 * components lay out as if they were full size.
 */

import React, { createContext, useContext } from "react";
import { useVideoConfig } from "remotion";

type CanvasSize = { width: number; height: number };

const CanvasContext = createContext<CanvasSize | null>(null);

export const CanvasProvider: React.FC<CanvasSize & { children: React.ReactNode }> = ({ width, height, children }) => (
  <CanvasContext.Provider value={{ width, height }}>{children}</CanvasContext.Provider>
);

export const useCanvasSize = (): CanvasSize => {
  const ctx = useContext(CanvasContext);
  const { width, height } = useVideoConfig();
  return ctx ?? { width, height };
};
