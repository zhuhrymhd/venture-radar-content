---
name: verify-sources
description: Verify a news item (funding round, event, deal) against its sources before it goes into a Tech & Venture Radar data file. Use whenever research results become a post, for example inside the funding-alert skill, or when asked to check, fact-check or verify a round, figure or claim. Decides confirmed / reported / skip and records the evidence.
---

# Verify sources

Shared verification rules for every format. The goal is to publish only what a source actually says, and to say how sure we are.

**Read the page itself**, not a search snippet. A source you could not open (paywall, error) does not count; note it and look for another.

## 1. Source tiers

| Tier | What | Data file `type` |
|---|---|---|
| **1** | Official: the company's or an investor's own announcement (press release, newsroom, blog, LinkedIn post from the company or investor's official account), or a regulatory filing. | `official` |
| **2** | Reputable media that cites the company or investors: established tech, business or financial press and specialist startup publications with editorial standards. | `media` |
| **3** | Everything else: aggregators, databases without a cited source, social posts from unofficial accounts, press-release mirrors without a date, AI-generated summaries. **Never enough on its own** and never listed as a source. | none |

Independent means different publishers that each did their own reporting. Two articles that both just rewrite the same press release, or one syndicated copy, count as one.

## 2. Decision

| Evidence | Result |
|---|---|
| At least one tier-1 source | **confirmed**: `"status": "confirmed"` |
| No tier 1, but two independent tier-2 sources | **confirmed** (both listed as `media`) |
| Only one tier-2 source | **reported**: `"status": "reported"`, and the headline must say "reportedly" |
| Story based on anonymous sources, "people familiar", rumours, or "in talks to raise" | **skip** (not a completed, attributable round) |
| Only tier 3 | **skip** |

## 3. What to check, field by field

- **Amount and currency**: exactly as the source states them. **Never convert** currencies, never round (write `25000000` for "€25 million", `1200000000` for "$1.2 billion"). If the amount is not disclosed, skip: funding alerts need a verified amount.
- **Stage**: the stage named by the source (`seed`, `series-a`…). If no stage is named, use `undisclosed-stage`. "Extension" or "top-up" of a Series A stays `series-a`. Debt and grants use `debt` / `grant`.
- **Investors**: only names that a source explicitly states. Lead investor(s) only if a source says "led by" (or equivalent). Everyone else goes in `otherInvestors`. Never add investors from memory or from older rounds.
- **Announcement date**: the date the round was announced (press release date), **not** the article date and not the date you read it. If only the article date is known and it's a tier-2 source reporting "today announced", the article date is the announcement date; say so in the notes.
- **Company HQ and what it does**: from the company's own site or the announcement. City and country of headquarters, not of an office.
- **Why it matters**: must be backed by one of the listed sources (`whyItMattersSource`). If no source supports it, it's opinion: move it into `context.analysis` or drop it.

### Events (EVENT RADAR)

- **Only the organizer's own site** (or its official registration page) confirms an event: name, start/end dates, city and country, registration link, organizer. A listing site, aggregator, media round-up or social post alone is **not enough → skip**.
- "Dates TBC", postponed, cancelled or online-only → skip.
- Record `verifiedOn` (the day you checked) and the organizer page as a source.

### FX rates (THE WEEK IN VC)

- **Official sources only**: ECB euro reference rates (preferred) or the currency's central bank. Never converter sites, blogs or memory.
- Rates for the **last business day of the week**; record the source name, URL and rate date in `data/fx/<rate-date>.json`.

## 4. Conflicts

- Sources disagree (amount, stage, investors, date): **use the official source** and record the conflict in the verification notes (what each source says).
- Sources disagree and there is **no official source**: **skip** the item and record why.

## 5. Recording

- Every source you rely on goes in the data file's `sources` with `name` (publisher or "Company press release"), `url`, `date` (publication date, `YYYY-MM-DD`) and `type`.
- Instagram captions list source names only; the URLs stay in the data file.
- **Never fill gaps with guesses or memory.** Leave optional fields out (`useOfFunds`, `otherInvestors: []`, `analysis`) rather than inventing them. If a required field can't be verified, skip the item.

## 6. Verification notes (report these to the user)

For each item, write:

```
<Company>: CONFIRMED | REPORTED | SKIPPED (<reason>)
- Amount: <as stated> (<source>)
- Stage: <as stated> (<source>)
- Lead / other investors: <names> (<source>)
- Announced: <date> (<source>; article date if different)
- HQ / what it does: <…> (<source>)
- Sources: tier 1: <…>; tier 2: <…>
- Conflicts / open points: <none or details>
```
