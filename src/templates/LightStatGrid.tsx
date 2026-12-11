/**
 * Key numbers on white (TECH PULSE; MARKET SIGNAL later): label, optional headline
 * (max 2 lines), 2–4 stat tiles; the block is centred vertically, the source line
 * stays pinned at the bottom. Overflow fails the render (SafeArea + text fit).
 */

import React from "react";
import { AbsoluteFill } from "remotion";
import { colors, spacing } from "../brand/tokens";
import { Headline } from "../components/Headline";
import { Label } from "../components/Label";
import { SafeArea } from "../components/SafeArea";
import { SourceLine } from "../components/SourceLine";
import { StatGrid } from "../components/StatGrid";
import type { SlideContext } from "./context";
import type { LightStatGridProps } from "./schemas";

export const LightStatGrid: React.FC<{ props: LightStatGridProps; ctx: SlideContext }> = ({ props, ctx }) => (
  <AbsoluteFill style={{ backgroundColor: colors.white }}>
    <SafeArea style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", paddingBottom: spacing.lg }}>
        <Label text={props.label} theme="light" delay={0} static={ctx.isStatic} />
        <div style={{ height: spacing.md }} />
        {props.headline ? (
          <>
            <Headline text={props.headline} theme="light" maxLines={2} delay={2} static={ctx.isStatic} />
            <div style={{ height: spacing.xl }} />
          </>
        ) : null}
        <StatGrid items={props.stats} theme="light" delay={8} static={ctx.isStatic} />
      </div>
      <SourceLine text={props.source} theme="light" delay={18} static={ctx.isStatic} />
    </SafeArea>
  </AbsoluteFill>
);
