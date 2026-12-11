/**
 * Test composition for `npm test`: a StatGrid tile label within the schema limit
 * (≤ 60 characters) that can't fit 2 lines of its tile must FAIL the render with
 * an error naming the text (scripts/test-components.mjs, test 3).
 */

import React from "react";
import { AbsoluteFill } from "remotion";
import { colors } from "../../brand/tokens";
import { SafeArea } from "../SafeArea";
import { StatGrid } from "../StatGrid";

/** 54 characters, but far too wide for 2 lines of a half-width tile. */
export const IMPOSSIBLE_STAT_LABEL = "WWWWWWWWWW WWWWWWWWWW WWWWWWWWWW WWWWWWWWWW WWWWWWWWWW";

export const StatGridOverflow: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: colors.white }}>
    <SafeArea>
      <StatGrid
        static
        items={[
          { value: 12, kind: "percent", label: "of firms use AI", tag: "2026 · Source" },
          { value: 3.5, kind: "multiple", label: IMPOSSIBLE_STAT_LABEL, tag: "2026 · Source" },
        ]}
      />
    </SafeArea>
  </AbsoluteFill>
);
