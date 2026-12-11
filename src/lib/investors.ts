/**
 * Investor names and activity from the funding log (INVESTOR WATCH, and any
 * format that counts investors).
 *
 * - Aliases: data/investor-aliases.json maps a variant to the canonical name
 *   ({ "a16z": "Andreessen Horowitz" }). Every count goes through
 *   `canonicalInvestor`, so variants are merged. Case, accents and punctuation
 *   are ignored on top of that ("N.E.A." = "NEA").
 * - Unknown variants: `variantCandidates` lists names that look like the same
 *   firm (same name without "Ventures" / "Capital" / …, or one is the initials
 *   of the other) and aren't covered by an alias, so a human can add an alias
 *   (same firm) or a "distinct" pair (different firms). The build reports them;
 *   it never merges on a guess.
 * - Led vs participated: an investor named in `lead_investors` led the round;
 *   one named only in `investors` participated. Both are counted separately.
 *
 * Pure (no file access): the CLIs read the alias file.
 */

import { z } from "zod";
import { nameKey } from "./csvLog";
import type { LogRow } from "./fundingLog";

export const INVESTOR_ALIASES = "data/investor-aliases.json";

const name = z.string().trim().min(1);

export const aliasFileSchema = z.strictObject({
  sample: z.boolean().optional(),
  /** Variant → canonical name, e.g. "a16z": "Andreessen Horowitz". */
  aliases: z.record(name, name),
  /** Pairs that look alike but are different firms (silences the variant report). */
  distinct: z.array(z.tuple([name, name])).optional(),
});

export type AliasFile = z.infer<typeof aliasFileSchema>;
export type Aliases = { map: Map<string, string>; distinct: Set<string> };

const pairKey = (a: string, b: string) => [nameKey(a), nameKey(b)].sort().join("|");

/** Validates the alias file: no chains (a canonical name that is itself an alias) and no alias pointing to itself. */
export const parseAliases = (input: unknown, fileName = INVESTOR_ALIASES): Aliases => {
  const r = aliasFileSchema.safeParse(input);
  if (!r.success) throw new Error(`Invalid alias file ${fileName}:\n${z.prettifyError(r.error)}`);
  const map = new Map<string, string>();
  const problems: string[] = [];
  for (const [variant, canonical] of Object.entries(r.data.aliases)) {
    if (nameKey(variant) === nameKey(canonical)) problems.push(`"${variant}" maps to itself (case and punctuation are ignored anyway).`);
    if (Object.keys(r.data.aliases).some((v) => nameKey(v) === nameKey(canonical))) {
      problems.push(`"${variant}" → "${canonical}", but "${canonical}" is itself an alias. Point every variant at the final name.`);
    }
    map.set(nameKey(variant), canonical);
  }
  if (problems.length) throw new Error(`Invalid alias file ${fileName}:\n${problems.map((p) => `✖ ${p}`).join("\n")}`);
  return { map, distinct: new Set((r.data.distinct ?? []).map(([a, b]) => pairKey(a, b))) };
};

export const NO_ALIASES: Aliases = { map: new Map(), distinct: new Set() };

/** Canonical name for a variant (alias), else the name as written. */
export const canonicalInvestor = (raw: string, aliases: Aliases) => aliases.map.get(nameKey(raw)) ?? raw.trim();

const splitList = (s: string) =>
  s
    .split(";")
    .map((x) => x.trim())
    .filter(Boolean);

export type InvestorActivity = {
  /** Display name: the alias's canonical name, else the most common spelling. */
  name: string;
  key: string;
  /** Distinct rounds the investor was in. */
  rounds: LogRow[];
  led: number;
  participated: number;
};

/**
 * Activity per investor over the given rows. A round counts once per investor;
 * led if the investor is in lead_investors, otherwise participated.
 * Sorted by rounds, then rounds led (both descending), then name.
 */
export const investorActivity = (rows: readonly LogRow[], aliases: Aliases): InvestorActivity[] => {
  type Acc = { spellings: Map<string, number>; canonical?: string; rounds: LogRow[]; led: number };
  const acc = new Map<string, Acc>();
  for (const row of rows) {
    const leads = splitList(row.lead_investors).map((n) => ({ raw: n, canon: canonicalInvestor(n, aliases) }));
    const others = splitList(row.investors).map((n) => ({ raw: n, canon: canonicalInvestor(n, aliases) }));
    const leadKeys = new Set(leads.map((l) => nameKey(l.canon)));
    const seen = new Set<string>();
    for (const inv of [...leads, ...others]) {
      const key = nameKey(inv.canon);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      const a: Acc = acc.get(key) ?? { spellings: new Map(), rounds: [], led: 0 };
      if (aliases.map.has(nameKey(inv.raw))) a.canonical = inv.canon;
      a.spellings.set(inv.canon, (a.spellings.get(inv.canon) ?? 0) + 1);
      a.rounds.push(row);
      if (leadKeys.has(key)) a.led++;
      acc.set(key, a);
    }
  }
  return [...acc.entries()]
    .map(([key, a]) => {
      const name = a.canonical ?? [...a.spellings.entries()].sort((x, y) => y[1] - x[1])[0][0];
      return { name, key, rounds: a.rounds, led: a.led, participated: a.rounds.length - a.led };
    })
    .sort((x, y) => y.rounds.length - x.rounds.length || y.led - x.led || x.name.localeCompare(y.name));
};

/** Words that don't identify a firm: "Lightspeed" and "Lightspeed Venture Partners" share the core "lightspeed". */
const GENERIC_WORDS =
  /\b(ventures?|venture partners|capital|partners?|vc|funds?|management|investments?|investors?|group|holdings?|equity|advisors?|llc|llp|lp|ltd|limited|inc|gmbh|ag|sa|bv|the|and|co)\b/gi;

const coreKey = (n: string) => nameKey(n.replace(GENERIC_WORDS, " "));
const initials = (n: string) =>
  n
    .replace(GENERIC_WORDS, " ")
    .split(/[\s&+-]+/)
    .filter(Boolean)
    .map((w) => w[0].toLowerCase())
    .join("");

export type VariantCandidate = { a: string; b: string; why: string };

/**
 * Names (after alias normalisation) that look like the same firm and aren't
 * settled by the alias file. Reported for a human to resolve; never merged here.
 */
export const variantCandidates = (names: readonly string[], aliases: Aliases): VariantCandidate[] => {
  const unique = [...new Map(names.map((n) => [nameKey(n), n])).values()];
  const out: VariantCandidate[] = [];
  for (let i = 0; i < unique.length; i++) {
    for (let j = i + 1; j < unique.length; j++) {
      const [a, b] = [unique[i], unique[j]];
      if (aliases.distinct.has(pairKey(a, b))) continue;
      const ca = coreKey(a);
      const cb = coreKey(b);
      let why: string | null = null;
      if (ca && ca === cb) why = "same name without generic words";
      else if (nameKey(a).length >= 2 && nameKey(a) === initials(b) && initials(b).length >= 2) why = `"${a}" matches the initials of "${b}"`;
      else if (nameKey(b).length >= 2 && nameKey(b) === initials(a) && initials(a).length >= 2) why = `"${b}" matches the initials of "${a}"`;
      if (why) out.push({ a, b, why });
    }
  }
  return out;
};

export const formatVariantReport = (candidates: readonly VariantCandidate[], aliasFile: string) =>
  candidates.length
    ? `! Possible investor name variants (not merged). If they are the same firm, add an alias to ${aliasFile}; if not, add them to "distinct":\n` +
      candidates.map((c) => `  - "${c.a}" / "${c.b}" (${c.why})`).join("\n")
    : null;
