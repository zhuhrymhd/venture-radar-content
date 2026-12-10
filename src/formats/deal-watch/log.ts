import { primarySource } from "../../lib/sourceLine";
import type { DealLogRow } from "../../lib/dealLog";
import type { BuiltDeal } from "./build";
import { partiesOf, type DealInput } from "./schema";

/** Deal log row for a rendered post. */
export const dealLogRowFor = (d: DealInput, built: BuiltDeal): DealLogRow => {
  const src = primarySource(d.sources);
  const disclosed = d.value !== "undisclosed" ? d.value : null;
  return {
    date: built.postDate,
    announced_date: d.announcedDate,
    deal_type: d.dealType,
    parties: partiesOf(d).join("; "),
    value: disclosed ? String(disclosed.amount) : "",
    currency: disclosed?.currency ?? "",
    figure_type: disclosed?.figure ?? "undisclosed",
    deal_status: d.status,
    regions: d.tags.region.join("; "),
    sectors: d.tags.sector.join("; "),
    source_name: src.name,
    source_url: src.url,
    post_id: built.postId,
    status: "rendered",
    published_date: "",
  };
};
