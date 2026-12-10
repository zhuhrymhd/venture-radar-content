/**
 * BigNumber: hero figure like "€25M" with a label under it ("Series A").
 * Amount comes from structured input ({ amount, currency }) and is formatted
 * by lib/money.ts, never typed as free text. Optional quick count-up (< 1s).
 * `text` replaces the figure when none was disclosed ("Undisclosed"); it may not contain digits.
 */

import React from "react";
import { useCurrentFrame } from "remotion";
import { fontFamilies, fontWeights, typeScale } from "../brand/tokens";
import { entranceStyle, motion, progress } from "../lib/motion";
import { formatMoney, formatMoneyCountUp, type Money } from "../lib/money";
import { useContentWidth } from "./SafeArea";
import { sizes } from "./sizes";
import { useFit } from "./text/useFit";
import { themes, type BaseProps } from "./theme";

export type BigNumberProps = BaseProps & {
  /** The figure. Give exactly one of money or text. */
  money?: Money;
  /** Word shown instead of a figure, e.g. "Undisclosed". No digits. */
  text?: string;
  /** Line under the figure, e.g. "Series A". */
  label?: string;
  /** Count up from 0 during the entrance. Default false. */
  countUp?: boolean;
  maxWidth?: number;
  /** Override the size range (defaults derived from the headline scale). */
  maxSize?: number;
  minSize?: number;
};

export const BigNumber: React.FC<BigNumberProps> = ({
  money,
  text,
  label,
  countUp = false,
  maxWidth,
  maxSize,
  minSize,
  theme = "dark",
  delay = 0,
  static: isStatic,
}) => {
  const frame = useCurrentFrame();
  const contentWidth = useContentWidth();
  const roles = themes[theme];
  if (Boolean(money) === Boolean(text)) throw new Error("BigNumber: give exactly one of money or text.");
  if (text && /\d/.test(text)) throw new Error(`BigNumber: text "${text}" contains digits; pass the amount as money instead.`);
  const finalText = money ? formatMoney(money) : text!;
  const numberStyle = {
    fontFamily: fontFamilies.body,
    fontWeight: fontWeights.bold,
    letterSpacing: "-0.03em",
    fontVariantNumeric: "tabular-nums",
  } as const;
  const fit = useFit({
    component: "BigNumber",
    text: finalText,
    ...numberStyle,
    maxWidth: maxWidth ?? contentWidth,
    maxLines: 1,
    maxSize: maxSize ?? sizes.bigNumber.max,
    minSize: minSize ?? sizes.bigNumber.min,
  });
  if (!fit) return null;

  const shown =
    money && countUp && !isStatic ? formatMoneyCountUp(money, progress(frame, delay, motion.countUp)) : finalText;
  const s = typeScale.subhead;

  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div
        style={{
          ...numberStyle,
          fontSize: fit.fontSize,
          // Figures have no descenders: trim the empty space under the digits.
          lineHeight: 0.86,
          color: roles.number,
          whiteSpace: "nowrap",
          ...entranceStyle(frame, delay, isStatic),
        }}
      >
        {shown}
      </div>
      {label ? (
        <div
          style={{
            marginTop: fit.fontSize * 0.12,
            fontFamily: s.family,
            fontWeight: s.weight,
            fontSize: s.size,
            lineHeight: s.lineHeight,
            color: roles.text,
            whiteSpace: "nowrap",
            ...entranceStyle(frame, delay + motion.stagger, isStatic),
          }}
        >
          {label}
        </div>
      ) : null}
    </div>
  );
};
