/**
 * Consistent money formatting from structured input (never free text).
 *   { amount: 25_000_000, currency: "EUR" } → "€25M"
 *   { amount: 1_200_000_000, currency: "USD" } → "$1.2B"
 *   { amount: 50_000_000, currency: "AED" } → "AED 50M"
 */

export type Money = {
  /** Full amount in major units, e.g. 25000000 for 25 million. */
  amount: number;
  /** ISO 4217 code, e.g. "EUR", "USD", "AED". */
  currency: string;
};

export type MoneyUnit = "" | "K" | "M" | "B";

/** Currencies written with a prefix symbol. Others use "CODE " (e.g. "AED 50M"). */
const SYMBOLS: Record<string, string> = {
  USD: "$",
  EUR: "€",
  GBP: "£",
  JPY: "¥",
  INR: "₹",
};

const UNIT_VALUE: Record<MoneyUnit, number> = { "": 1, K: 1e3, M: 1e6, B: 1e9 };

export const moneyUnit = (amount: number): MoneyUnit =>
  amount >= 1e9 ? "B" : amount >= 1e6 ? "M" : amount >= 1e3 ? "K" : "";

export const currencyPrefix = (currency: string): string => {
  if (!/^[A-Z]{3}$/.test(currency)) {
    throw new Error(`Invalid currency code "${currency}". Use a 3-letter ISO code such as "EUR".`);
  }
  return SYMBOLS[currency] ?? `${currency} `;
};

/** Number part only, in a given unit: 1.25 → "1.25", 25 → "25", 12.5 → "12.5". */
export const formatScaled = (value: number, fractionDigits?: number): string => {
  const digits = fractionDigits ?? (value < 10 ? 2 : value < 100 ? 1 : 0);
  const s = value.toFixed(digits);
  // Strip trailing zeros only after a decimal point ("1.20" → "1.2", "10" stays "10").
  return s.includes(".") ? s.replace(/0+$/, "").replace(/\.$/, "") : s;
};

export type MoneyFormatOptions = {
  unit?: MoneyUnit;
  fractionDigits?: number;
  /** "symbol" (default): €25M. "code": EUR 25M (used for approximate totals). */
  prefixStyle?: "symbol" | "code";
};

export const formatMoney = (money: Money, options: MoneyFormatOptions = {}): string => {
  const { amount, currency } = money;
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error(`Invalid amount ${amount} for ${currency}. Amounts must be positive numbers.`);
  }
  const symbol = currencyPrefix(currency); // also validates the code
  const prefix = options.prefixStyle === "code" ? `${currency} ` : symbol;
  const unit = options.unit ?? moneyUnit(amount);
  return `${prefix}${formatScaled(amount / UNIT_VALUE[unit], options.fractionDigits)}${unit}`;
};

/** Digits after the decimal point in the final formatted value (keeps count-up stable). */
export const fractionDigitsOf = (money: Money): number => {
  const unit = moneyUnit(money.amount);
  const s = formatScaled(money.amount / UNIT_VALUE[unit]);
  return s.includes(".") ? s.split(".")[1].length : 0;
};

/**
 * Count-up frame: the value at `fraction` (0..1) of the final amount, in the
 * final unit and with the final number of decimals, so the width barely moves.
 */
export const formatMoneyCountUp = (money: Money, fraction: number): string => {
  const unit = moneyUnit(money.amount);
  const digits = fractionDigitsOf(money);
  const scaled = (money.amount * Math.max(0, Math.min(1, fraction))) / UNIT_VALUE[unit];
  return `${currencyPrefix(money.currency)}${scaled.toFixed(digits)}${unit}`;
};
