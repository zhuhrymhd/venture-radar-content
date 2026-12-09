import { useMemo } from "react";
import { useFontsLoaded } from "../../brand/fonts";
import { fitLines, type FitResult, type FitSpec } from "./fit";

/**
 * Auto-fit inside a component. Returns null until fonts are loaded (the frame
 * is held meanwhile), then the fitted size and lines. Throws on overflow, which
 * fails the render with a clear message.
 */
export const useFit = (spec: FitSpec, deps: unknown[] = []): FitResult | null => {
  const loaded = useFontsLoaded();
  const { alsoFits: _ignored, ...serialisable } = spec;
  const key = JSON.stringify(serialisable);
  return useMemo(
    () => (loaded ? fitLines(spec) : null),
    [loaded, key, ...deps],
  );
};
