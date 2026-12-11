/**
 * FX file for THE WEEK IN VC: data/fx/<rate-date>.json.
 *
 *   {
 *     "base": "USD",
 *     "rateDate": "2026-12-04",
 *     "source": { "name": "ECB euro reference rates", "url": "https://…" },
 *     "rates": { "EUR": 1.0841, "GBP": 1.2702, "AED": 0.2723 }
 *   }
 *
 * rates[CODE] = value of 1 CODE in USD. From ECB EUR-based rates:
 * rates.EUR = USD per EUR; rates.X = (USD per EUR) / (X per EUR).
 * Used only for ranking and the "approx." total; slides show original amounts.
 */

import { z } from "zod";
import type { Fx } from "../../lib/totals";

const currency = z.string().regex(/^[A-Z]{3}$/);

export const fxFileSchema = z.strictObject({
  sample: z.boolean().optional(),
  base: z.literal("USD", { error: 'FX base must be "USD".' }),
  rateDate: z.iso.date(),
  source: z.strictObject({ name: z.string().trim().min(1), url: z.url({ protocol: /^https?$/ }) }),
  rates: z.record(currency, z.number().positive()),
});

export type FxFile = z.infer<typeof fxFileSchema>;

/**
 * Validates an FX file for a period (a week, or a MARKET SIGNAL window) and the
 * currencies it must cover. Returns the Fx used by lib/totals.
 * `monday` / `sunday` are the period's first and last day; `periodName` names it in errors.
 */
export const validateFxFile = (
  input: unknown,
  o: { fileName: string; monday: string; sunday: string; currencies: string[]; periodName?: string },
): { fx: Fx; file: FxFile } => {
  const period = o.periodName ?? "the week";
  const r = fxFileSchema.safeParse(input);
  if (!r.success) throw new Error(`Invalid FX file ${o.fileName}:\n${z.prettifyError(r.error)}`);
  const f = r.data;
  const problems: string[] = [];
  const base = o.fileName.replace(/^.*[\\/]/, "").replace(/\.json$/, "");
  if (base !== f.rateDate) problems.push(`file name must be ${f.rateDate}.json (its rateDate).`);
  if (f.rateDate < o.monday || f.rateDate > o.sunday) {
    problems.push(`rateDate ${f.rateDate} is outside ${period} ${o.monday}…${o.sunday}. Use the last business day of ${period}.`);
  }
  const missing = o.currencies.filter((c) => c !== "USD" && !(c in f.rates));
  if (missing.length) problems.push(`missing rate(s) for ${missing.join(", ")}.`);
  if (problems.length) throw new Error(`Invalid FX file ${o.fileName}:\n${problems.map((p) => `✖ ${p}`).join("\n")}`);
  return { fx: { base: "USD", rates: f.rates, rateDate: f.rateDate, source: f.source.name }, file: f };
};
