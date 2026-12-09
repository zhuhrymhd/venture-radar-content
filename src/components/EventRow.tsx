/**
 * EventRow / EventList: event rows for EVENT RADAR. Each row has a date block
 * ("14–16" over "JAN"), the event name (max 2 lines, throws if longer),
 * city + country, and an audience chip. Thin dividers like FactRows.
 */

import React from "react";
import { useCurrentFrame } from "remotion";
import { fontWeights, spacing, typeScale } from "../brand/tokens";
import { dateBlockText } from "../lib/dates";
import { entranceStyle, motion } from "../lib/motion";
import { Chip } from "./Chip";
import { useContentWidth } from "./SafeArea";
import { sizes } from "./sizes";
import { LineText } from "./text/LineText";
import { useFit } from "./text/useFit";
import { themes, type BaseProps, type Theme } from "./theme";

export type EventItem = {
  name: string;
  startDate: string;
  endDate: string;
  city: string;
  country: string;
  /** Chip text, e.g. "Founders". */
  audience: string;
};

const DATE_COLUMN = 200;
const COLUMN_GAP = spacing.md;
/** Event rows carry more per row than FactRows; generous padding keeps 1–4 rows airy. */
const ROW_PAD_Y = spacing.lg;

const Row: React.FC<{ item: EventItem; width: number; theme: Theme; delay: number; isStatic?: boolean; last: boolean }> = ({
  item,
  width,
  theme,
  delay,
  isStatic,
  last,
}) => {
  const frame = useCurrentFrame();
  const roles = themes[theme];
  const b = typeScale.body;
  const l = typeScale.label;
  const block = dateBlockText(item.startDate, item.endDate);
  const crossMonth = block.parts.length === 2;
  const textWidth = width - DATE_COLUMN - COLUMN_GAP;
  const nameFit = useFit({
    component: "EventRow name",
    text: item.name,
    fontFamily: b.family,
    fontWeight: fontWeights.semibold,
    maxWidth: textWidth,
    maxLines: 2,
    maxSize: b.min,
    minSize: b.min,
  });
  const placeFit = useFit({
    component: "EventRow place",
    text: `${item.city}, ${item.country}`,
    fontFamily: b.family,
    fontWeight: fontWeights.regular,
    maxWidth: textWidth - 300,
    maxLines: 1,
    maxSize: sizes.caption,
    minSize: sizes.caption,
  });
  const daysFit = useFit({
    component: "EventRow date",
    // Same month: "14–16" on its own line. Across months: the longer of "29 DEC –" / "2 JAN" lines (day part).
    text: crossMonth ? block.parts.map((p) => p.day).join("  ") : block.parts[0].day,
    fontFamily: b.family,
    fontWeight: fontWeights.bold,
    fontVariantNumeric: "tabular-nums",
    maxWidth: DATE_COLUMN,
    maxLines: 1,
    maxSize: typeScale.subhead.size,
    minSize: sizes.caption,
  });
  if (!nameFit || !placeFit || !daysFit) return null;
  const dayStyle: React.CSSProperties = {
    fontFamily: b.family,
    fontWeight: fontWeights.bold,
    fontSize: daysFit.fontSize,
    fontVariantNumeric: "tabular-nums",
    color: roles.number,
    whiteSpace: "nowrap",
  };
  const monthStyle: React.CSSProperties = {
    fontFamily: l.family,
    fontWeight: l.weight,
    fontSize: sizes.caption,
    letterSpacing: l.letterSpacing,
    color: roles.muted,
    whiteSpace: "nowrap",
  };
  return (
    <div
      style={{
        display: "flex",
        gap: COLUMN_GAP,
        padding: `${ROW_PAD_Y}px 0`,
        borderTop: `2px solid ${roles.divider}`,
        borderBottom: last ? `2px solid ${roles.divider}` : undefined,
        ...entranceStyle(frame, delay, isStatic),
      }}
    >
      <div style={{ width: DATE_COLUMN, flexShrink: 0 }}>
        {crossMonth ? (
          // "29 DEC –" over "2 JAN": day large, month small, read as one range.
          block.parts.map((p, i) => (
            <div key={i} style={{ display: "flex", alignItems: "baseline", gap: spacing.xxs, whiteSpace: "nowrap", lineHeight: 1.15 }}>
              <span style={dayStyle}>{p.day}</span>
              <span style={monthStyle}>
                {p.month}
                {i === 0 ? " –" : ""}
              </span>
            </div>
          ))
        ) : (
          <>
            <div style={{ ...dayStyle, lineHeight: 1.05 }}>{block.parts[0].day}</div>
            <div style={{ ...monthStyle, marginTop: spacing.xxs }}>{block.parts[0].month}</div>
          </>
        )}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: b.family, fontWeight: fontWeights.semibold, fontSize: nameFit.fontSize, lineHeight: 1.2, color: roles.text }}>
          {nameFit.lines.map((line, i) => (
            <div key={i} style={{ whiteSpace: "nowrap" }}>
              <LineText words={line} />
            </div>
          ))}
        </div>
        <div style={{ marginTop: spacing.xs, display: "flex", alignItems: "center", justifyContent: "space-between", gap: spacing.sm }}>
          <div style={{ fontFamily: b.family, fontSize: placeFit.fontSize, color: roles.muted, whiteSpace: "nowrap" }}>
            {item.city}, {item.country}
          </div>
          <Chip text={item.audience} theme={theme} static />
        </div>
      </div>
    </div>
  );
};

export { dateBlockText };

export type EventListProps = BaseProps & { items: EventItem[]; maxWidth?: number };

export const EventList: React.FC<EventListProps> = ({ items, maxWidth, theme = "light", delay = 0, static: isStatic }) => {
  const contentWidth = useContentWidth();
  if (items.length < 1 || items.length > 4) throw new Error(`EventList shows 1–4 events per slide, got ${items.length}.`);
  const width = maxWidth ?? contentWidth;
  return (
    <div style={{ width }}>
      {items.map((item, i) => (
        <Row
          key={`${item.name}-${item.startDate}`}
          item={item}
          width={width}
          theme={theme}
          delay={delay + i * motion.stagger}
          isStatic={isStatic}
          last={i === items.length - 1}
        />
      ))}
    </div>
  );
};
