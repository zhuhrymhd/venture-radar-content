/** Event list on white (EVENT RADAR): label, up to 4 event rows, source. */

import React from "react";
import { AbsoluteFill } from "remotion";
import { colors, spacing } from "../brand/tokens";
import { EventList } from "../components/EventRow";
import { Label } from "../components/Label";
import { SafeArea } from "../components/SafeArea";
import { SourceLine } from "../components/SourceLine";
import type { SlideContext } from "./context";
import type { LightEventListProps } from "./schemas";

export const LightEventList: React.FC<{ props: LightEventListProps; ctx: SlideContext }> = ({ props, ctx }) => (
  <AbsoluteFill style={{ backgroundColor: colors.white }}>
    <SafeArea style={{ display: "flex", flexDirection: "column" }}>
      <Label text={props.label} theme="light" delay={0} static={ctx.isStatic} />
      <div style={{ height: spacing.xl }} />
      <EventList items={props.events} theme="light" delay={4} static={ctx.isStatic} />
      <div style={{ flex: 1, minHeight: spacing.md }} />
      <SourceLine text={props.source} theme="light" delay={18} static={ctx.isStatic} />
    </SafeArea>
  </AbsoluteFill>
);
