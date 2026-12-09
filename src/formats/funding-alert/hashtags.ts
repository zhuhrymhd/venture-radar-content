/**
 * Picks 5–8 hashtags from the curated lists only (src/config/funding.ts,
 * src/config/sectors.ts), by stage, sector and region. Deterministic order:
 * core → stage → 1st tag per sector → 1st region tag → 2nd tags → general fill.
 */

import { FUNDING_HASHTAGS, REGIONS, STAGES, type Region, type Stage } from "../../config/funding";
import { SECTORS, type Sector } from "../../config/sectors";

export const selectHashtags = (input: { stage: Stage; sectors: readonly Sector[]; region: Region }): string[] => {
  const sectorTags = input.sectors.map((s) => SECTORS[s].hashtags as readonly string[]);
  const regionTags = REGIONS[input.region].hashtags as readonly string[];
  const stageTag = STAGES[input.stage].hashtag;

  const ordered = [
    ...FUNDING_HASHTAGS.core,
    ...(stageTag ? [stageTag] : []),
    ...sectorTags.map((t) => t[0]),
    ...regionTags.slice(0, 1),
    ...sectorTags.flatMap((t) => t.slice(1)),
    ...regionTags.slice(1),
  ].filter(Boolean);

  const out: string[] = [];
  for (const tag of ordered) if (!out.includes(tag) && out.length < FUNDING_HASHTAGS.max) out.push(tag);
  for (const tag of FUNDING_HASHTAGS.general) if (out.length < FUNDING_HASHTAGS.min && !out.includes(tag)) out.push(tag);
  return out;
};
