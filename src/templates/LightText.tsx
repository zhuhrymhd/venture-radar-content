/**
 * Context or analysis on white: label, headline, body (vertically centred), source
 * (pinned at the bottom). Analysis is labelled "Analysis".
 */

import React from "react";
import { AbsoluteFill } from "remotion";
import { colors, spacing } from "../brand/tokens";
import { Body } from "../components/Body";
import { Headline } from "../components/Headline";
import { Label } from "../components/Label";
import { SafeArea } from "../components/SafeArea";
import { SourceLine } from "../components/SourceLine";
import type { SlideContext } from "./context";
import type { LightTextProps } from "./schemas";

export const LightText: React.FC<{ props: LightTextProps; ctx: SlideContext }> = ({ props, ctx }) => (
  <AbsoluteFill style={{ backgroundColor: colors.white }}>
    <SafeArea style={{ display: "flex", flexDirection: "column" }}>
      {/* Label + headline + body are centred vertically; the source stays pinned at the bottom. */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", paddingBottom: spacing.lg }}>
        <Label text={props.label} theme="light" delay={0} static={ctx.isStatic} />
        <div style={{ height: spacing.md }} />
        <Headline text={props.headline} theme="light" delay={2} static={ctx.isStatic} />
        <div style={{ height: spacing.xl }} />
        <Body text={props.body} theme="light" maxWidth={860} delay={14} static={ctx.isStatic} />
      </div>
      <SourceLine text={props.source} theme="light" delay={18} static={ctx.isStatic} />
    </SafeArea>
  </AbsoluteFill>
);
