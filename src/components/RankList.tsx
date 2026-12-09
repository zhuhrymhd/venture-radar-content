/**
 * RankList: numbered list of up to 5 rows (company, amount, short descriptor),
 * e.g. "Top 5 funding rounds this week". Amounts are structured Money.
 * The ORDER IS COMPUTED: rows are sorted by amount (largest first). With mixed
 * currencies, pass `fx` so amounts can be compared; without it, this throws.
 * Company and descriptor are one line each; throws if they overflow.
 */

import { measureText } from "@remotion/layout-utils";
import React, { useMemo } from "react";
import { useCurrentFrame } from "remotion";
import { useFontsLoaded } from "../brand/fonts";
import { fontFamilies, fontWeights, typeScale } from "../brand/tokens";
import { entranceStyle, motion } from "../lib/motion";
import { formatMoney, type Money } from "../lib/money";
import { rankByAmount, type Fx } from "../lib/totals";
import { useContentWidth } from "./SafeArea";
import { sizes } from "./sizes";
import { useFit } from "./text/useFit";
import { themes, type BaseProps, type Theme } from "./theme";

export type RankItem = { company: string; money: Money; descriptor?: string };

export type RankListProps = BaseProps & { items: RankItem[]; fx?: Fx; maxWidth?: number };

const RANK_COLUMN = 72;
const GAP = 24;
const COMPANY_SIZE = typeScale.body.min;
const AMOUNT_SIZE = typeScale.body.max;

const amountStyle = {
  fontFamily: fontFamilies.body,
  fontWeight: fontWeights.bold,
  fontVariantNumeric: "tabular-nums",
} as const;

const Row: React.FC<{
  item: RankItem;
  rank: number;
  mainWidth: number;
  amountWidth: number;
  theme: Theme;
  delay: number;
  isStatic?: boolean;
  last: boolean;
}> = ({ item, rank, mainWidth, amountWidth, theme, delay, isStatic, last }) => {
  const frame = useCurrentFrame();
  const roles = themes[theme];
  const companyFit = useFit({
    component: "RankList company",
    text: item.company,
    fontFamily: fontFamilies.body,
    fontWeight: fontWeights.semibold,
    maxWidth: mainWidth,
    maxLines: 1,
    maxSize: COMPANY_SIZE,
    minSize: COMPANY_SIZE,
  });
  const descriptorFit = useFit({
    component: "RankList descriptor",
    text: item.descriptor ?? " ",
    fontFamily: fontFamilies.body,
    fontWeight: fontWeights.regular,
    maxWidth: mainWidth,
    maxLines: 1,
    maxSize: sizes.caption,
    minSize: sizes.caption,
  });
  if (!companyFit || !descriptorFit) return null;
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: GAP,
        padding: `${sizes.rowPadY * 0.75}px 0`,
        borderTop: `2px solid ${roles.divider}`,
        borderBottom: last ? `2px solid ${roles.divider}` : undefined,
        ...entranceStyle(frame, delay, isStatic),
      }}
    >
      <div
        style={{
          width: RANK_COLUMN - GAP,
          flexShrink: 0,
          ...amountStyle,
          fontSize: sizes.rankNumber,
          lineHeight: 1,
          color: roles.marker,
        }}
      >
        {rank}
      </div>
      <div style={{ width: mainWidth, flexShrink: 0 }}>
        <div
          style={{
            fontFamily: fontFamilies.body,
            fontWeight: fontWeights.semibold,
            fontSize: COMPANY_SIZE,
            lineHeight: 1.2,
            color: roles.text,
            whiteSpace: "nowrap",
          }}
        >
          {item.company}
        </div>
        {item.descriptor ? (
          <div
            style={{
              marginTop: 4,
              fontFamily: fontFamilies.body,
              fontWeight: fontWeights.regular,
              fontSize: sizes.caption,
              lineHeight: 1.3,
              color: roles.muted,
              whiteSpace: "nowrap",
            }}
          >
            {item.descriptor}
          </div>
        ) : null}
      </div>
      <div
        style={{
          width: amountWidth,
          flexShrink: 0,
          textAlign: "right",
          ...amountStyle,
          fontSize: AMOUNT_SIZE,
          lineHeight: 1,
          color: roles.number,
          whiteSpace: "nowrap",
        }}
      >
        {formatMoney(item.money)}
      </div>
    </div>
  );
};

export const RankList: React.FC<RankListProps> = ({
  items: input,
  fx,
  maxWidth,
  theme = "light",
  delay = 0,
  static: isStatic,
}) => {
  const contentWidth = useContentWidth();
  const loaded = useFontsLoaded();
  if (input.length < 1 || input.length > 5) {
    throw new Error(`RankList needs 1–5 items, got ${input.length}.`);
  }
  const items = rankByAmount(input, fx);
  const width = maxWidth ?? contentWidth;
  const amountKey = items.map((i) => formatMoney(i.money)).join("|");
  const amountWidth = useMemo(
    () =>
      loaded
        ? Math.ceil(
            Math.max(
              ...amountKey.split("|").map(
                (text) => measureText({ text, ...amountStyle, fontSize: AMOUNT_SIZE, validateFontIsLoaded: true }).width,
              ),
            ),
          ) + 4
        : 0,
    [loaded, amountKey],
  );
  if (!loaded) return null;
  const mainWidth = width - RANK_COLUMN - GAP - amountWidth;
  return (
    <div style={{ width }}>
      {items.map((item, i) => (
        <Row
          key={`${item.company}-${i}`}
          item={item}
          rank={i + 1}
          mainWidth={mainWidth}
          amountWidth={amountWidth}
          theme={theme}
          delay={delay + i * motion.stagger}
          isStatic={isStatic}
          last={i === items.length - 1}
        />
      ))}
    </div>
  );
};
