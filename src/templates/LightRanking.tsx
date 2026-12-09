/**
 * Ranking on white: label, headline, ranked list, source.
 * - Order is computed (largest amount first); mixed currencies need `fx`.
 * - Write {{total}} in the headline for a computed total ("approx. USD 1.27B"
 *   when currencies are mixed) and {{count}} for the number of items.
 *   Hand-typed amounts/percentages are rejected.
 */

import React from "react";
import { AbsoluteFill } from "remotion";
import { colors, spacing } from "../brand/tokens";
import { Headline } from "../components/Headline";
import { Label } from "../components/Label";
import { RankList } from "../components/RankList";
import { SafeArea } from "../components/SafeArea";
import { SourceLine } from "../components/SourceLine";
import type { SlideContext } from "./context";
import { resolveRanking } from "./ranking";
import type { LightRankingProps } from "./schemas";

export const LightRanking: React.FC<{ props: LightRankingProps; ctx: SlideContext }> = ({ props, ctx }) => {
  const { headline, source } = resolveRanking(props);
  return (
    <AbsoluteFill style={{ backgroundColor: colors.white }}>
      <SafeArea style={{ display: "flex", flexDirection: "column" }}>
        <Label text={props.label} theme="light" delay={0} static={ctx.isStatic} />
        <div style={{ height: spacing.md }} />
        <Headline text={headline} theme="light" maxLines={2} delay={2} static={ctx.isStatic} />
        <div style={{ height: spacing.xxl }} />
        <RankList items={props.items} fx={props.fx} theme="light" delay={8} static={ctx.isStatic} />
        <div style={{ flex: 1, minHeight: spacing.lg }} />
        <SourceLine text={source} theme="light" delay={18} static={ctx.isStatic} />
      </SafeArea>
    </AbsoluteFill>
  );
};
