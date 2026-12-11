/**
 * Preview only: data components on white, laid out like FUNDING ALERT data
 * slides. Sample companies and figures are fictional.
 */

import React from "react";
import { AbsoluteFill } from "remotion";
import { colors, spacing } from "../../brand/tokens";
import { BigNumber } from "../BigNumber";
import { Body } from "../Body";
import { ChipRow } from "../Chip";
import { FactRows } from "../FactRows";
import { Headline } from "../Headline";
import { Label } from "../Label";
import { RankList } from "../RankList";
import { SafeArea } from "../SafeArea";
import { SourceLine } from "../SourceLine";
import { fillPlaceholders } from "../../lib/placeholders";
import { computeTotal, type Fx } from "../../lib/totals";
import type { RankItem } from "../RankList";

/** Illustrative rates for the fictional showcase data. Real posts cite a real source. */
const SAMPLE_FX: Fx = {
  base: "USD",
  rates: { EUR: 1.08, GBP: 1.27, AED: 0.2723 },
  rateDate: "2026-12-08",
  source: "Illustrative sample rates",
};

const RANK_ITEMS: RankItem[] = [
  { company: "Northwind AI", money: { amount: 25_000_000, currency: "EUR" }, descriptor: "Freight compliance automation, NL" },
  { company: "Helio Grid", money: { amount: 1_200_000_000, currency: "USD" }, descriptor: "Grid-scale battery storage, US" },
  { company: "Brightloom Labs", money: { amount: 18_000_000, currency: "GBP" }, descriptor: "Developer security tools, UK" },
  { company: "Qamar Health", money: { amount: 50_000_000, currency: "AED" }, descriptor: "Clinic management software, UAE" },
  { company: "Fjordline Bio", money: { amount: 9_500_000, currency: "EUR" }, descriptor: "Marine-based biomaterials, NO" },
];

/** Funding details slide: BigNumber, FactRows, Body, chips, source. */
export const LightShowcase: React.FC<{ static?: boolean }> = ({ static: isStatic }) => (
  <AbsoluteFill style={{ backgroundColor: colors.white }}>
    <SafeArea style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Label text="Funding alert" theme="light" delay={0} static={isStatic} />
        <ChipRow items={["AI", "Europe"]} theme="light" delay={2} static={isStatic} />
      </div>
      <div style={{ height: spacing.lg }} />
      <BigNumber
        money={{ amount: 25_000_000, currency: "EUR" }}
        label="Series A"
        countUp
        theme="light"
        delay={4}
        static={isStatic}
      />
      <div style={{ height: spacing.lg }} />
      <FactRows
        theme="light"
        delay={6}
        static={isStatic}
        rows={[
          { label: "Company", value: "Northwind AI" },
          { label: "Lead investor", value: "Harbor Lane Capital" },
          { label: "Investors", value: "Lumen Ventures, Atlas Partners, Kestrel Fund" },
          { label: "HQ", value: "Rotterdam, Netherlands" },
          { label: "Sector", value: "Freight compliance software" },
        ]}
      />
      <div style={{ height: spacing.lg }} />
      <Body
        theme="light"
        text="Northwind will use the round to expand into Germany and the Nordics."
        maxWidth={860}
        delay={16}
        static={isStatic}
      />
      <div style={{ flex: 1, minHeight: spacing.md }} />
      <SourceLine theme="light" text="Company announcement, 9 Dec 2026" delay={18} static={isStatic} />
    </SafeArea>
  </AbsoluteFill>
);

/** Ranking slide: light Headline with accent + RankList + source. */
export const LightRankingShowcase: React.FC<{ static?: boolean }> = ({ static: isStatic }) => (
  <AbsoluteFill style={{ backgroundColor: colors.white }}>
    <SafeArea style={{ display: "flex", flexDirection: "column" }}>
      <Label text="Week in VC" theme="light" delay={0} static={isStatic} />
      <div style={{ height: spacing.md }} />
      <Headline
        theme="light"
        text={fillPlaceholders(
          "Top 5 rounds: [[{{total}}]]",
          { total: computeTotal(RANK_ITEMS.map((i) => i.money!), SAMPLE_FX).text },
          "showcase headline",
        )}
        maxLines={2}
        delay={2}
        static={isStatic}
      />
      <div style={{ height: spacing.xxl }} />
      <RankList
        theme="light"
        delay={8}
        static={isStatic}
        items={RANK_ITEMS}
        fx={SAMPLE_FX}
      />
      <div style={{ flex: 1, minHeight: spacing.lg }} />
      <SourceLine
        theme="light"
        text={`Company announcements, 2–8 Dec 2026. FX: ${SAMPLE_FX.source}, ${SAMPLE_FX.rateDate}`}
        delay={18}
        static={isStatic}
      />
    </SafeArea>
  </AbsoluteFill>
);
