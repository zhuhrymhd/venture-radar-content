/**
 * TECH PULSE caption (shared assembly in src/lib/caption.ts), 50–100 words:
 *   ¶1 facts: "On <date>, <what changed>." · status sentence (regulation, policy,
 *      standards) · "Key figures: <stat> <label>; …" (numbers only from keyStats;
 *      stats already in the text via {{statN}} aren't repeated)
 *   ¶2 facts: who is affected (headline + body)
 *   ¶3 "Our read: For investors, … For founders, …" (analysis)
 * then the sources line and 5–8 curated hashtags (#TechPulse, sectors, type, fill).
 */

import { DEVELOPMENT_TYPES, PULSE_HASHTAGS, REGULATORY_TYPES } from "../../config/techPulse";
import { SECTORS } from "../../config/sectors";
import { stripAccent } from "../../components/text/accent";
import { assembleCaption, type Caption } from "../../lib/caption";
import { formatDate } from "../../lib/dates";
import { pickHashtags } from "../../lib/hashtags";
import { fillPlaceholders } from "../../lib/placeholders";
import { formatStat } from "../../lib/stats";
import { ensurePeriod } from "../../lib/text";
import type { KeyStat, TechPulseData } from "./schema";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2025", "Mar 2026", "9 Dec 2026". */
export const asOfText = (asOf: string) => {
  const [y, m, day] = asOf.split("-");
  return day ? formatDate(asOf) : m ? `${MONTHS[Number(m) - 1]} ${y}` : y;
};

/** {{stat1}} … {{stat4}} → formatted key stats. */
export const statValues = (d: Pick<TechPulseData, "keyStats">): Record<string, string> =>
  Object.fromEntries(d.keyStats.map((s, i) => [`stat${i + 1}`, formatStat(s)]));

/** Fills {{statN}} in a text field. */
export const fill = (d: Pick<TechPulseData, "keyStats">, s: string, where: string) => fillPlaceholders(s, statValues(d), where);

/** Status in plain words, so a proposal is never read as law. */
export const statusSentence = (d: TechPulseData): string | null => {
  const { status, effectiveDate, type } = d.development;
  if (!status || !REGULATORY_TYPES.includes(type)) return null;
  if (status === "proposed") return type === "standard" ? "Status: draft, not yet final." : "Status: proposal, not yet adopted.";
  if (status === "adopted") {
    return effectiveDate ? `Status: adopted, applies from ${formatDate(effectiveDate.date)}.` : "Status: adopted, start date not yet set.";
  }
  return `Status: in force since ${formatDate(effectiveDate!.date)}.`;
};

/** "On 9 Dec 2026, the European Commission proposed …" (lowercases a leading The / A / An only). */
export const developmentSentence = (d: TechPulseData) => {
  const t = fill(d, d.development.text, "development.text");
  const lead = /^(The|A|An)\s/.test(t) ? t[0].toLowerCase() + t.slice(1) : t;
  return `On ${formatDate(d.development.date)}, ${ensurePeriod(lead)}`;
};

export const statPhrase = (s: KeyStat) => `${formatStat(s)} ${s.label}`;

/** Stats already shown through {{statN}} in the development or who-is-affected text aren't repeated. */
const usedInText = (d: TechPulseData) =>
  new Set([d.development.text, d.whoIsAffected.headline, d.whoIsAffected.body].flatMap((t) => [...t.matchAll(/\{\{\s*stat(\d+)\s*\}\}/g)].map((m) => Number(m[1]) - 1)));

/** "Key figures: 41% of large firms …; €1.2B …." (null when every stat is already in the text). */
export const keyFiguresSentence = (d: TechPulseData) => {
  const used = usedInText(d);
  const rest = d.keyStats.filter((_, i) => !used.has(i));
  return rest.length ? `${rest.length > 1 ? "Key figures" : "Key figure"}: ${rest.map(statPhrase).join("; ")}.` : null;
};

/** "For investors, … For founders, …" (slide body and caption). */
export const implicationsText = (d: TechPulseData) =>
  `For investors, ${ensurePeriod(fill(d, d.implications.forInvestors, "implications.forInvestors"))} For founders, ${ensurePeriod(fill(d, d.implications.forFounders, "implications.forFounders"))}`;

export const selectPulseHashtags = (d: TechPulseData): string[] => {
  const sectorTags = d.topic.sectors.map((s) => SECTORS[s].hashtags as readonly string[]);
  return pickHashtags({
    ordered: [
      ...PULSE_HASHTAGS.core,
      ...sectorTags.map((t) => t[0]),
      DEVELOPMENT_TYPES[d.development.type].hashtag,
      ...sectorTags.flatMap((t) => t.slice(1)),
    ],
    general: PULSE_HASHTAGS.general,
    min: PULSE_HASHTAGS.min,
    max: PULSE_HASHTAGS.max,
  });
};

export const buildPulseCaption = (d: TechPulseData, headline: string): Caption =>
  assembleCaption({
    headline,
    paragraphs: [
      [developmentSentence(d), statusSentence(d), keyFiguresSentence(d)].filter(Boolean).join(" "),
      `${ensurePeriod(stripAccent(fill(d, d.whoIsAffected.headline, "whoIsAffected.headline")))} ${ensurePeriod(fill(d, d.whoIsAffected.body, "whoIsAffected.body"))}`,
      `Our read: ${implicationsText(d)}`,
    ],
    sourceNames: d.sources.map((s) => s.name),
    hashtags: selectPulseHashtags(d),
    fix: {
      short: "Add detail to development.text or whoIsAffected.body.",
      long: "Shorten development.text, whoIsAffected or the implications, or shorten the stat labels (the slides carry the detail).",
    },
  });
