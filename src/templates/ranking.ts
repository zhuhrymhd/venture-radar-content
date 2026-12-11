/**
 * LightRanking text resolution (pure: no React), shared by the template and
 * carousel validation so errors surface before rendering.
 */

import { assertNoTypedFigures, fillPlaceholders } from "../lib/placeholders";
import { computeTotal } from "../lib/totals";
import type { LightRankingProps } from "./schemas";

/** Resolves the headline and source text. */
export const resolveRanking = (props: LightRankingProps) => {
  assertNoTypedFigures(
    props.headline,
    "LightRanking headline",
    "Totals must be computed: write {{total}} instead of typing the amount.",
  );
  const needsTotal = /\{\{\s*total\s*\}\}/.test(props.headline);
  const total = needsTotal ? computeTotal(props.items.map((i) => i.money!), props.fx) : null;
  const values: Record<string, string> = { count: String(props.items.length) };
  if (total) values.total = total.text;
  const headline = fillPlaceholders(props.headline, values, "LightRanking headline");
  const source = total?.approx && total.fx ? `${props.source}. FX: ${total.fx.source}, ${total.fx.rateDate}` : props.source;
  return { headline, source };
};
