import type { PulseLogRow } from "../../lib/techPulseLog";
import type { BuiltPulse } from "./build";
import type { TechPulseInput } from "./schema";

/** Tech pulse log row for a rendered post. */
export const pulseLogRowFor = (d: TechPulseInput, built: BuiltPulse): PulseLogRow => ({
  date: built.postDate,
  topic_slug: d.topic.slug,
  sector: d.topic.sectors.join("; "),
  regions: d.topic.regions.join("; "),
  source_names: d.sources.map((s) => s.name).join("; "),
  source_urls: d.sources.map((s) => s.url).join("; "),
  post_id: built.postId,
  status: "rendered",
  published_date: "",
});
