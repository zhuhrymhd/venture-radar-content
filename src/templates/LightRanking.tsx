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
import { assertNoTypedFigures, fillPlaceholders } from "../lib/placeholders";
import { computeTotal } from "../lib/totals";
import type { SlideContext } from "./context";
import type { LightRankingProps } from "./schemas";

/** Resolves the headline and source text. Also used by validation, so errors surface before rendering. */
export const resolveRanking = (props: LightRankingProps) => {
  assertNoTypedFigures(
    props.headline,
    "LightRanking headline",
    "Totals must be computed: write {{total}} instead of typing the amount.",
  );
  const needsTotal = /\{\{\s*total\s*\}\}/.test(props.headline);
  const total = needsTotal ? computeTotal(props.items.map((i) => i.money), props.fx) : null;
  const values: Record<string, string> = { count: String(props.items.length) };
  if (total) values.total = total.text;
  const headline = fillPlaceholders(props.headline, values, "LightRanking headline");
  const source = total?.approx && total.fx ? `${props.source}. FX: ${total.fx.source}, ${total.fx.rateDate}` : props.source;
  return { headline, source };
};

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
