/**
 * Reproducible filter on funding-log rows: MARKET SIGNAL themes and INVESTOR
 * WATCH focus use it, so anyone can re-run a post's numbers from the log.
 *
 * Every dimension that is set must match (AND); within a dimension any value
 * matches (OR):
 *   sectors  any of the round's sectors (log column `sectors`, not only the primary one)
 *   regions  the round's region
 *   stages   the round's stage
 *   keywords a word in the company's oneLiner (log column `one_liner`) that starts
 *            with the keyword, case-insensitive ("audit" matches "audits", "auditing")
 */

import { z } from "zod";
import { REGION_IDS, REGIONS, STAGE_IDS, STAGES, type Region, type Stage } from "../config/funding";
import { SECTOR_IDS, SECTORS, type Sector } from "../config/sectors";
import type { LogRow } from "./fundingLog";

const unique = <T,>(a: readonly T[]) => new Set(a).size === a.length;

export const roundFilterSchema = z
  .strictObject({
    sectors: z.array(z.enum(SECTOR_IDS)).min(1).max(5).refine(unique, "Duplicate sectors").optional(),
    regions: z.array(z.enum(REGION_IDS)).min(1).max(3).refine(unique, "Duplicate regions").optional(),
    stages: z.array(z.enum(STAGE_IDS)).min(1).max(8).refine(unique, "Duplicate stages").optional(),
    keywords: z
      .array(
        z
          .string()
          .trim()
          .regex(/^[\p{L}][\p{L}\p{N}-]{2,39}$/u, "A keyword is one word of 3–40 letters (digits and hyphens allowed after the first letter)."),
      )
      .min(1)
      .max(8)
      .refine((a) => unique(a.map((k) => k.toLowerCase())), "Duplicate keywords")
      .optional(),
  });

export type RoundFilter = z.infer<typeof roundFilterSchema>;

const splitList = (s: string) =>
  s
    .split(";")
    .map((x) => x.trim())
    .filter(Boolean);

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const keywordMatch = (oneLiner: string, kw: string) => new RegExp(`(?<![\\p{L}\\p{N}])${escape(kw)}`, "iu").test(oneLiner);

export const matchesFilter = (row: LogRow, f: RoundFilter): boolean =>
  (!f.sectors || splitList(row.sectors).some((s) => (f.sectors as string[]).includes(s))) &&
  (!f.regions || (f.regions as string[]).includes(row.region)) &&
  (!f.stages || (f.stages as string[]).includes(row.stage)) &&
  (!f.keywords || f.keywords.some((k) => keywordMatch(row.one_liner, k)));

/** Rows the keyword filter can't judge (no one_liner: written before the column existed, see npm run log:backfill). */
export const rowsMissingOneLiner = (rows: readonly LogRow[], f: RoundFilter) => (f.keywords ? rows.filter((r) => !r.one_liner.trim()) : []);

/** "sectors AI or Fintech; oneLiner keywords “compliance” or “audit”; Europe" (dimensions that aren't set are left out). */
export const describeFilter = (f: RoundFilter): string => {
  const or = (a: string[]) => (a.length > 1 ? `${a.slice(0, -1).join(", ")} or ${a.at(-1)}` : a[0]);
  return [
    f.sectors ? `${f.sectors.length > 1 ? "sectors" : "sector"} ${or(f.sectors.map((s) => SECTORS[s as Sector].label))}` : null,
    f.keywords ? `oneLiner ${f.keywords.length > 1 ? "keywords" : "keyword"} ${or(f.keywords.map((k) => `“${k}”`))}` : null,
    f.regions ? `${f.regions.length > 1 ? "regions" : "region"} ${or(f.regions.map((r) => REGIONS[r as Region].label ?? "Other"))}` : null,
    f.stages ? `${f.stages.length > 1 ? "stages" : "stage"} ${or(f.stages.map((s) => STAGES[s as Stage].label))}` : null,
  ]
    .filter(Boolean)
    .join("; ");
};
