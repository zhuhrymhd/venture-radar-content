/** Slide 1: video background, logo, label, headline (+ optional highlight), swipe hint. */

import React from "react";
import { AbsoluteFill } from "remotion";
import { spacing } from "../brand/tokens";
import { BackgroundLoop } from "../background/BackgroundLoop";
import { Headline } from "../components/Headline";
import { Label } from "../components/Label";
import { Logo } from "../components/Logo";
import { SafeArea } from "../components/SafeArea";
import { SwipeHint } from "../components/SwipeHint";
import type { SlideContext } from "./context";
import type { DarkHeroProps } from "./schemas";

export const DarkHero: React.FC<{ props: DarkHeroProps; ctx: SlideContext }> = ({ props, ctx }) => (
  <AbsoluteFill>
    <BackgroundLoop seed={ctx.seed} />
    <SafeArea style={{ display: "flex", flexDirection: "column" }}>
      <Logo delay={0} static={ctx.isStatic} />
      <div style={{ flex: 1, minHeight: spacing.xl }} />
      <Label text={props.label} delay={4} static={ctx.isStatic} />
      <div style={{ height: spacing.md }} />
      <Headline text={props.headline} highlight={props.highlight} delay={6} static={ctx.isStatic} />
      <div style={{ flex: 1.4, minHeight: spacing.xl }} />
      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <SwipeHint delay={20} static={ctx.isStatic} />
      </div>
    </SafeArea>
  </AbsoluteFill>
);
