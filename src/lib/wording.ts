/**
 * Running-text wording for regions and sectors, shared by the caption builders
 * (vc movement, startup spotlight).
 */

import { GLOBAL_REGION, REGIONS, type RegionOrGlobal } from "../config/funding";

/** Fact-row label: "Europe", "Global", "Other regions". */
export const regionLabel = (r: RegionOrGlobal) => (r === GLOBAL_REGION ? "Global" : (REGIONS[r].label ?? "Other regions"));

/** In running text: "the Middle East". */
export const regionPhrase = (r: RegionOrGlobal) =>
  r === "middle-east" ? "the Middle East" : r === "other" ? "other regions" : regionLabel(r);

/** Countries that take "the" in running text. */
const THE_COUNTRIES = /^(Netherlands|United States|United Kingdom|United Arab Emirates|Philippines|Czech Republic|Bahamas|Gambia|Maldives)$/;

/** In running text: "the Netherlands", "Germany". */
export const countryPhrase = (c: string) => (THE_COUNTRIES.test(c) ? `the ${c}` : c);

/** "AI and climate tech": canonical labels, lowercased unless they are acronyms or brand-cased (SaaS). */
export const sectorWord = (label: string) => (/^\p{Lu}\p{Ll}*(\s|$|-)/u.test(label) ? label[0].toLowerCase() + label.slice(1) : label);
