/**
 * Preview only: every text component on the dark video background, laid out
 * like a FUNDING ALERT slide 1. Sample companies are fictional.
 */

import React from "react";
import { AbsoluteFill } from "remotion";
import { spacing } from "../../brand/tokens";
import { BackgroundLoop } from "../../background/BackgroundLoop";
import { Body } from "../Body";
import { ChipRow } from "../Chip";
import { Headline } from "../Headline";
import { Label } from "../Label";
import { Logo } from "../Logo";
import { SafeArea } from "../SafeArea";
import { SourceLine } from "../SourceLine";
import { SwipeHint } from "../SwipeHint";

export const DarkShowcase: React.FC<{ static?: boolean }> = ({ static: isStatic }) => (
  <AbsoluteFill>
    <BackgroundLoop seed="showcase-dark" />
    <SafeArea style={{ display: "flex", flexDirection: "column" }}>
      <Logo delay={0} static={isStatic} />
      <div style={{ flex: 1, minHeight: spacing.xl }} />
      <div style={{ display: "flex", flexDirection: "column" }}>
        <Label text="Funding alert" delay={2} static={isStatic} />
        <div style={{ height: spacing.md }} />
        <Headline
          text="Northwind AI raises [[€25M]] to automate freight paperwork"
          highlight="Series A"
          delay={4}
          static={isStatic}
        />
        <div style={{ height: spacing.lg }} />
        <Body
          text="The round, led by Harbor Lane Capital, funds expansion into Germany and the Nordics."
          maxWidth={820}
          delay={10}
          static={isStatic}
        />
        <div style={{ height: spacing.lg }} />
        <ChipRow items={["AI", "Logistics", "Europe"]} delay={14} static={isStatic} />
      </div>
      <div style={{ flex: 1, minHeight: spacing.xl }} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
        <SourceLine text="Company announcement, 9 Dec 2026" maxWidth={640} delay={16} static={isStatic} />
        <SwipeHint delay={18} static={isStatic} />
      </div>
    </SafeArea>
  </AbsoluteFill>
);
