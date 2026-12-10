import type { FundLogRow } from "../../lib/fundLog";
import { primarySource } from "../../lib/sourceLine";
import type { BuiltFund } from "./build";
import type { FundInput } from "./schema";

/** Fund log row for a rendered post. */
export const fundLogRowFor = (d: FundInput, built: BuiltFund): FundLogRow => {
  const src = primarySource(d.sources);
  const size = d.fund.size !== "undisclosed" ? d.fund.size : null;
  return {
    date: built.postDate,
    announced_date: d.announcedDate,
    firm: d.firm.name,
    firm_type: d.firm.type,
    fund: d.fund.name,
    size: size ? String(size.amount) : "",
    currency: size?.currency ?? "",
    size_type: d.sizeType,
    regions: d.focus.regions.join("; "),
    sectors: d.focus.sectors.join("; "),
    source_name: src.name,
    source_url: src.url,
    post_id: built.postId,
    status: "rendered",
    published_date: "",
  };
};
