import type { LogRow } from "../../lib/fundingLog";
import { primarySource } from "../../lib/sourceLine";
import type { BuiltFundingAlert, FundingInput } from "./build";

/** Funding log row for a rendered post. */
export const fundingLogRowFor = (d: FundingInput, built: BuiltFundingAlert): LogRow => {
  const src = primarySource(d.sources);
  return {
    date: built.postDate,
    announced_date: d.round.announcedDate,
    company: d.company.name,
    stage: d.round.stage,
    amount: String(d.round.amount),
    currency: d.round.currency,
    lead_investors: d.round.leadInvestors.join("; "),
    investors: [...d.round.leadInvestors, ...d.round.otherInvestors].join("; "),
    region: d.tags.region,
    sectors: d.tags.sector.join("; "),
    one_liner: d.company.oneLiner,
    source_url: src.url,
    source_name: src.name,
    post_id: built.postId,
    status: "rendered",
    published_date: "",
  };
};
