/**
 * FundList: up to 5 fund rows (firm, "fund · size type", size or "Undisclosed"),
 * e.g. "New funds this week". Same row layout as RankList, but NOT ranked: rows
 * keep the given order (THE WEEK IN VC sorts them by announcement date), so
 * amounts in different currencies or of different size types are never compared.
 */

import React from "react";
import { formatMoney, type Money } from "../lib/money";
import { FigureRows } from "./RankList";
import type { BaseProps } from "./theme";

export type FundItem = { firm: string; fund: string; sizeType: string; money?: Money };

export type FundListProps = BaseProps & { items: FundItem[]; maxWidth?: number };

export const FundList: React.FC<FundListProps> = ({ items, maxWidth, theme = "light", delay = 0, static: isStatic }) => {
  if (items.length < 1 || items.length > 5) throw new Error(`FundList needs 1–5 items, got ${items.length}.`);
  return (
    <FigureRows
      rows={items.map((i) => ({
        title: i.firm,
        descriptor: `${i.fund} · ${i.sizeType}`,
        figure: i.money ? formatMoney(i.money) : "Undisclosed",
      }))}
      numbered={false}
      name="FundList"
      maxWidth={maxWidth}
      theme={theme}
      delay={delay}
      static={isStatic}
    />
  );
};
