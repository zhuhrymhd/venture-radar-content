/** Funding / deal details on white: label, chips, big number (or "Undisclosed"), fact rows, optional body, source. */

import React from "react";
import { AbsoluteFill } from "remotion";
import { colors, spacing } from "../brand/tokens";
import { BigNumber } from "../components/BigNumber";
import { Body } from "../components/Body";
import { ChipRow } from "../components/Chip";
import { FactRows } from "../components/FactRows";
import { Label } from "../components/Label";
import { SafeArea } from "../components/SafeArea";
import { SourceLine } from "../components/SourceLine";
import type { SlideContext } from "./context";
import type { LightFactsProps } from "./schemas";

export const LightFacts: React.FC<{ props: LightFactsProps; ctx: SlideContext }> = ({ props, ctx }) => (
  <AbsoluteFill style={{ backgroundColor: colors.white }}>
    <SafeArea style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Label text={props.label} theme="light" delay={0} static={ctx.isStatic} />
        {props.chips?.length ? <ChipRow items={props.chips} theme="light" delay={2} static={ctx.isStatic} /> : null}
      </div>
      <div style={{ height: spacing.lg }} />
      <BigNumber money={props.money} text={props.figureText} label={props.moneyLabel} countUp theme="light" delay={4} static={ctx.isStatic} />
      <div style={{ height: spacing.lg }} />
      <FactRows rows={props.facts} theme="light" delay={6} static={ctx.isStatic} />
      {props.body ? (
        <>
          <div style={{ height: spacing.lg }} />
          <Body text={props.body} theme="light" maxWidth={860} delay={16} static={ctx.isStatic} />
        </>
      ) : null}
      <div style={{ flex: 1, minHeight: spacing.md }} />
      <SourceLine text={props.source} theme="light" delay={18} static={ctx.isStatic} />
    </SafeArea>
  </AbsoluteFill>
);
