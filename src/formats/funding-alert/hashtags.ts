/**
 * Picks 5–8 hashtags from the curated lists only (src/config/funding.ts,
 * src/config/sectors.ts), by stage, sector and region. Deterministic order:
 * core → stage → 1st tag per sector → 1st region tag → 2nd tags → general fill.
 */

import { FUNDING_HASHTAGS, REGIONS, STAGES, type Region, type Stage } from "../../config/funding";
import { SECTORS, type Sector } from "../../config/sectors";
import { pickHashtags } from "../../lib/hashtags";

export const selectHashtags = (input: { stage: Stage; sectors: readonly Sector[]; region: Region }): string[] => {
  const sectorTags = input.sectors.map((s) => SECTORS[s].hashtags as readonly string[]);
  const regionTags = REGIONS[input.region].hashtags as readonly string[];
  const stageTag = STAGES[input.stage].hashtag;

  return pickHashtags({
    ordered: [
      ...FUNDING_HASHTAGS.core,
      stageTag,
      ...sectorTags.map((t) => t[0]),
      ...regionTags.slice(0, 1),
      ...sectorTags.flatMap((t) => t.slice(1)),
      ...regionTags.slice(1),
    ],
    general: FUNDING_HASHTAGS.general,
    min: FUNDING_HASHTAGS.min,
    max: FUNDING_HASHTAGS.max,
  });
};
