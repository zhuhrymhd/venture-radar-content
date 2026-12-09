/**
 * Totals and rankings are COMPUTED from the data, never typed by hand.
 *
 * - Same currency: exact sum, e.g. "€34.5M".
 * - Mixed currencies: requires an explicit `fx` object (base currency, rates,
 *   rate date, source). The result is shown as "approx. USD 1.27B".
 *   Without fx, computing a total (or ranking across currencies) throws.
 */

import { formatMoney, type Money } from "./money";

/**
 * FX input. `rates[CODE]` = value of 1 unit of CODE in the base currency.
 * Example (base USD): { EUR: 1.08 } means €1 = $1.08.
 */
export type Fx = {
  base: string;
  rates: Record<string, number>;
  /** Date of the rates, YYYY-MM-DD. */
  rateDate: string;
  /** Where the rates come from, e.g. "ECB euro reference rates". */
  source: string;
};

export type Total = {
  money: Money;
  /** True when currencies were converted (mixed currencies). */
  approx: boolean;
  /** Display text: "€34.5M" or "approx. USD 1.27B". */
  text: string;
  currencies: string[];
  fx?: Fx;
};

export class DataRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DataRuleError";
  }
}

const currenciesOf = (items: Money[]) => [...new Set(items.map((m) => m.currency))];

const validateFx = (fx: Fx, needed: string[]) => {
  if (!fx.source?.trim()) throw new DataRuleError("fx.source is required (where the exchange rates come from).");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fx.rateDate ?? "")) {
    throw new DataRuleError(`fx.rateDate must be YYYY-MM-DD, got "${fx.rateDate}".`);
  }
  for (const c of needed) {
    if (c === fx.base) continue;
    const r = fx.rates?.[c];
    if (!(typeof r === "number" && Number.isFinite(r) && r > 0)) {
      throw new DataRuleError(`fx.rates has no valid rate for ${c} (base ${fx.base}).`);
    }
  }
};

/** Converts an amount into the fx base currency. */
export const toBase = (m: Money, fx: Fx): number => (m.currency === fx.base ? m.amount : m.amount * fx.rates[m.currency]);

const mixedError = (what: string, currencies: string[]) =>
  new DataRuleError(
    `Cannot ${what}: items use mixed currencies (${currencies.join(", ")}). ` +
      `Add an "fx" object { base, rates, rateDate, source } to the input, or don't show a ${what === "compute a total" ? "total" : "ranking"}.`,
  );

export const computeTotal = (items: Money[], fx?: Fx): Total => {
  if (items.length === 0) throw new DataRuleError("Cannot compute a total of zero items.");
  const currencies = currenciesOf(items);
  if (currencies.length === 1) {
    const money = { amount: items.reduce((s, m) => s + m.amount, 0), currency: currencies[0] };
    return { money, approx: false, text: formatMoney(money), currencies };
  }
  if (!fx) throw mixedError("compute a total", currencies);
  validateFx(fx, currencies);
  const money = { amount: items.reduce((s, m) => s + toBase(m, fx), 0), currency: fx.base };
  return { money, approx: true, text: `approx. ${formatMoney(money, { prefixStyle: "code" })}`, currencies, fx };
};

/** Sorts by amount, largest first. Mixed currencies need fx to compare. */
export const rankByAmount = <T extends { money: Money }>(items: T[], fx?: Fx): T[] => {
  const currencies = currenciesOf(items.map((i) => i.money));
  if (currencies.length > 1) {
    if (!fx) throw mixedError("rank amounts", currencies);
    validateFx(fx, currencies);
    return [...items].sort((a, b) => toBase(b.money, fx) - toBase(a.money, fx));
  }
  return [...items].sort((a, b) => b.money.amount - a.money.amount);
};
