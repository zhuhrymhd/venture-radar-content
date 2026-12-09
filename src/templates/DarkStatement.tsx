/** McKinsey slide-2 style: headline, one phrase on a highlight block, short body. No logo. */

import React from "react";
import { AbsoluteFill } from "remotion";
import { spacing } from "../brand/tokens";
import { BackgroundLoop } from "../background/BackgroundLoop";
import { Body } from "../components/Body";
import { Headline } from "../components/Headline";
import { SafeArea } from "../components/SafeArea";
import type { SlideContext } from "./context";
import type { DarkStatementProps } from "./schemas";

export const DarkStatement: React.FC<{ props: DarkStatementProps; ctx: SlideContext }> = ({ props, ctx }) => (
  <AbsoluteFill>
    <BackgroundLoop seed={ctx.seed} />
    <SafeArea style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ flex: 1 }} />
      <Headline text={props.headline} highlight={props.highlight} delay={0} static={ctx.isStatic} />
      <div style={{ height: spacing.xl }} />
      <Body text={props.body} maxWidth={860} delay={14} static={ctx.isStatic} />
      <div style={{ flex: 1.4 }} />
    </SafeArea>
  </AbsoluteFill>
);
