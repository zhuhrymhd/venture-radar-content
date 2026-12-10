/** Fund list on white (THE WEEK IN VC "New funds this week"): label, headline, up to 5 fund rows, source. No ranking, no total. */

import React from "react";
import { AbsoluteFill } from "remotion";
import { colors, spacing } from "../brand/tokens";
import { FundList } from "../components/FundList";
import { Headline } from "../components/Headline";
import { Label } from "../components/Label";
import { SafeArea } from "../components/SafeArea";
import { SourceLine } from "../components/SourceLine";
import type { SlideContext } from "./context";
import type { LightFundListProps } from "./schemas";

export const LightFundList: React.FC<{ props: LightFundListProps; ctx: SlideContext }> = ({ props, ctx }) => (
  <AbsoluteFill style={{ backgroundColor: colors.white }}>
    <SafeArea style={{ display: "flex", flexDirection: "column" }}>
      <Label text={props.label} theme="light" delay={0} static={ctx.isStatic} />
      <div style={{ height: spacing.md }} />
      <Headline text={props.headline} theme="light" maxLines={2} delay={2} static={ctx.isStatic} />
      <div style={{ height: spacing.xxl }} />
      <FundList items={props.funds} theme="light" delay={8} static={ctx.isStatic} />
      <div style={{ flex: 1, minHeight: spacing.lg }} />
      <SourceLine text={props.source} theme="light" delay={18} static={ctx.isStatic} />
    </SafeArea>
  </AbsoluteFill>
);
