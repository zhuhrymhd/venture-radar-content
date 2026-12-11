/**
 * Last slide: dark background, logo, channel line, follow handle, optional
 * disclosure line, source names. Editorial only: no sales message for Roads2Rome
 * or VentureFit Lens (they appear only in a disclosure).
 */

import React from "react";
import { AbsoluteFill } from "remotion";
import { spacing } from "../brand/tokens";
import { BackgroundLoop } from "../background/BackgroundLoop";
import { Headline } from "../components/Headline";
import { HighlightBlock } from "../components/HighlightBlock";
import { Logo } from "../components/Logo";
import { SafeArea } from "../components/SafeArea";
import { SourceLine } from "../components/SourceLine";
import { channel, handleIsSet } from "../config/channel";
import type { SlideContext } from "./context";
import type { OutroProps } from "./schemas";

export const Outro: React.FC<{ props: OutroProps; ctx: SlideContext }> = ({ props, ctx }) => {
  const names = props.sourcesSummary ?? [...new Set(ctx.sources.map((s) => s.name))].join("; ");
  return (
    <AbsoluteFill>
      <BackgroundLoop seed={ctx.seed} />
      <SafeArea style={{ display: "flex", flexDirection: "column" }}>
        <Logo delay={0} static={ctx.isStatic} />
        <div style={{ flex: 1 }} />
        <Headline text={props.tagline ?? channel.tagline} maxWidth={900} delay={4} static={ctx.isStatic} />
        {handleIsSet(channel.handle) ? (
          <>
            <div style={{ height: spacing.xl }} />
            <HighlightBlock text={`Follow ${channel.handle}`} delay={14} static={ctx.isStatic} />
          </>
        ) : null}
        <div style={{ flex: 1.2 }} />
        {props.disclosure ? (
          <>
            <SourceLine prefix="Disclosure: " text={props.disclosure} delay={16} static={ctx.isStatic} />
            <div style={{ height: spacing.sm }} />
          </>
        ) : null}
        <SourceLine prefix="Sources: " text={names} delay={18} static={ctx.isStatic} />
      </SafeArea>
    </AbsoluteFill>
  );
};
