import type { LogRow as FundingLogRow } from "../../lib/fundingLog";
import { nameKey } from "../../lib/csvLog";
import type { SpotlightLogRow } from "../../lib/spotlightLog";
import type { BuiltSpotlight } from "./build";
import type { SpotlightData, SpotlightInput } from "./schema";

/** Spotlight log row for a rendered post (source = the hook's source). */
export const spotlightLogRowFor = (d: SpotlightInput, built: BuiltSpotlight): SpotlightLogRow => {
  const src = d.sources[d.hook.source];
  return {
    date: built.postDate,
    company: d.company.name,
    hook_type: d.hook.type,
    regions: d.markets.regions.join("; "),
    sectors: d.markets.sectors.join("; "),
    source_name: src.name,
    source_url: src.url,
    post_id: built.postId,
    status: "rendered",
    published_date: "",
  };
};

export class FundingAlertLinkError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FundingAlertLinkError";
  }
}

/**
 * funding.lastRound.fundingAlert must point to a row in the funding log for the
 * same company, stage, amount, currency and announcement date: the spotlight
 * repeats what our alert already verified, so they can't disagree.
 */
export const checkFundingAlertLink = (d: Pick<SpotlightData, "company" | "funding">, rows: readonly FundingLogRow[], logName: string): FundingLogRow | null => {
  const r = d.funding?.lastRound;
  if (!r?.fundingAlert) return null;
  const row = rows.find((x) => x.post_id === r.fundingAlert);
  if (!row) throw new FundingAlertLinkError(`funding.lastRound.fundingAlert "${r.fundingAlert}" is not in ${logName}. Use the post id of a rendered funding alert, or leave it out.`);
  const problems: string[] = [];
  if (nameKey(row.company) !== nameKey(d.company.name)) problems.push(`company "${row.company}" ≠ "${d.company.name}"`);
  if (row.stage !== r.stage) problems.push(`stage ${row.stage} ≠ ${r.stage}`);
  if (row.announced_date !== r.date) problems.push(`announced ${row.announced_date} ≠ ${r.date}`);
  if (r.amount === "undisclosed") problems.push(`the alert has ${row.amount} ${row.currency}, the spotlight says undisclosed`);
  else if (Number(row.amount) !== r.amount.amount || row.currency !== r.amount.currency) {
    problems.push(`amount ${row.amount} ${row.currency} ≠ ${r.amount.amount} ${r.amount.currency}`);
  }
  if (problems.length) {
    throw new FundingAlertLinkError(`funding.lastRound doesn't match the linked funding alert ${row.post_id} (${logName}): ${problems.join("; ")}. Fix the data file (the alert was verified) or the link.`);
  }
  return row;
};
