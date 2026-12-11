---
name: verify-sources
description: Verify a news item (funding round, event, deal, fund announcement, startup profile, technology development and its stats) against its sources before it goes into a Tech & Venture Radar data file. Use whenever research results become a post, for example inside the funding-alert skill, or when asked to check, fact-check or verify a round, figure or claim. Decides confirmed / reported / skip and records the evidence.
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
- **Headlines on fact slides** (all formats: statement slides, facts slides, "How it works", "Who is affected"): must be **directly supported** by the source behind that slide. A headline that interprets ("feel it first", "carry the risk", "is drawing more money") is analysis: move the point to the Analysis slide or attribute it ("…, the Commission says"). Only the Analysis slide and "Our read:" may interpret.
- **Analysis vs our own data** (all formats, above all MARKET SIGNAL, INVESTOR WATCH and THE WEEK IN VC): every claim in an analysis ("Our read:") that refers to our data or a post's own figures must match the computed numbers (the build's printed facts, the slides). Opinion may interpret the numbers, never contradict them: "often joining rather than leading" when the investors mostly led, "rising" when the count fell, "mostly early stage" when most rounds were Series B. Check each such claim against the numbers before the build; rewrite or drop it if it doesn't match.

### Deals (DEAL WATCH)

The three most common mistakes are the **deal value**, the **figure type** and the **status**. Check each against the source text, word for word in meaning.

- **Official sources** (tier 1) for deals: the acquirer's or target's announcement, the listing company's prospectus or press release, the **exchange's** listing notice, or a **regulator filing** (e.g. SEC 8-K / S-1 / F-1, competition authority decision). Confirmed deals need at least one; media only → `"reported": true` and "reportedly" in the headline. "In talks", "exploring a sale", "considering an IPO", "people familiar" → **skip** (no agreed deal).
- **Value**: only a figure a source states for **this** deal. No figure stated → `"value": "undisclosed"` (never estimate, never take a figure from "valued at about" in unsourced commentary). Never convert currencies.
- **Figure type** (`value.figure`): what the number measures.
  - `dealValue`: the price paid for the company or the stake ("for $420M", "in a deal worth"). Includes debt only if the source says so; note it.
  - `amountRaised`: money raised in the IPO / SPAC deal (shares sold × offer price; say whether it includes the over-allotment if the source does).
  - `valuation`: what the company is worth at the deal or listing price ("values the company at", market capitalisation at listing).
  An acquisition "valuing the company at $X" where $X is the price paid is a `dealValue`. A headline "$2B IPO" usually means a valuation, not money raised: read the release.
- **Status**: the deal's stage today, from the latest source.
  - `announced`: definitive agreement signed and announced; IPO publicly announced (intention to float, price range). A new deal is `announced` even though closing still needs shareholder and regulatory approvals: that is normal for every signed deal.
  - `pending-approval`: a later update says the deal is now held up at an approval step (e.g. an in-depth regulatory review, a shareholder vote scheduled, an exchange approval awaited). Use it for status updates, not for a fresh announcement.
  - `completed`: the source says the deal closed / was completed.
  - `listed`: shares have started trading (give `listingDate` and `ticker`).
  - `withdrawn`: called off, terminated or IPO postponed indefinitely.
  "Agreed to acquire" is not "acquired". An IPO that priced but hasn't started trading is not `listed`.
- **Announced date**: when the deal was **first** announced (press release / filing date), not the article date. For a completed deal, the closing date goes in `completedDate` (with its source) only if a source states it; for an IPO, the first trading day goes in `listingDate`.
- **Expected close**: only if a source states it ("expected to close in Q1 2027"); record which source (`expectedClose.source`).
- **Rationale**: the companies' own stated reason, attributed ("Acme said …"), with its source. Your own reading of the deal goes in `context.analysis`.
- **Parties and HQs**: exact legal/brand names as the announcement writes them; HQ city and country from the companies' own sites. A cross-border deal lists both regions.

### Funds (VC MOVEMENT)

The key checks are the **size type** and **target vs closed**. Most fund mistakes report a target as money raised, or a first close as the fund size.

- **Official sources** (tier 1) for funds: the firm's own announcement (site, LinkedIn post from the firm's account, press release), an **LP's** announcement naming its commitment (e.g. a sovereign fund, a pension fund, the European Investment Fund), or a **regulator filing** (SEC Form D, fund registration notices). Confirmed funds need at least one; media only → `"reported": true` and "reportedly" in the headline. "Is in talks with LPs", "plans to raise", "people familiar" → **skip** (no launched fund).
- **Size type** (`sizeType`): what the stated number is.
  - `target`: the amount the firm aims to raise ("targeting", "aims to raise", "seeking"). Nothing has been raised yet as far as the post is concerned. Never write "raised".
  - `first-close`: money committed at the first close. The size is the first-close amount, not the target.
  - `final-close`: the fund has closed ("final close", "closed at", "closed its … fund"). An "oversubscribed" fund that only held a first close is still a first close.
  - `hard-cap`: the stated maximum the fund can take.
  - `commitment`: a sovereign, corporate or institutional investor commits a sum to tech / venture investing (a programme, fund-of-funds or a new CVC arm funded from the balance sheet).
  If the source doesn't say which it is ("a new €200M fund"), look for the firm's own wording; still unclear → skip, or ask.
- **Size**: only the figure a source states for that size type. Not stated → `"size": "undisclosed"`. Never convert currencies; never add a first close and a later close together yourself.
- **Announced date**: when this size type was first announced (firm or LP release, filing date), not the article date. A close date (`closeDate`) only if a source states it; it may be before the announcement.
- **Firm and fund**: the firm's name and the fund's name as the firm writes them ("Fund III", "Alder Peak Ventures III"). For a corporate VC, the firm is the corporate parent (`firm.type: "cvc"`); HQ from the firm's own site.
- **Focus**: stages, sectors, regions and ticket size from the firm's own description of this fund. Ticket size only if stated.
- **People, LPs, previous fund**: only names and figures a source states, each with its source index. Never list LPs from memory or from earlier funds.
- **Strategy**: the firm's own stated strategy or a quote, attributed ("Jane Doe said …"), with its source. Your own reading goes in `context.analysis`.

### Startup profiles (STARTUP SPOTLIGHT)

A profile repeats many small facts, and the usual mistakes are **founder names and roles**, the **founding year** and the **total raised**. Check each against a source and record which one.

- **Source types** in spotlight files: `company` (the company's own site, blog, press release, founders' posts), `official` (another party's own announcement: an investor, customer, partner, award organiser, company registry) and `media`. At least one source must not be the company's.
- **Founders**: names and roles exactly as the company's team page, a registry or a reputable profile states them. Co-founders who left are not listed as founders unless a source still calls them that. A founder's background only if a source states it.
- **Founding year**: from the company's own site or a registry (e.g. Companies House, KvK, Handelsregister). Media often confuse the founding year with the launch or incorporation year: if sources differ, prefer the registry and note the conflict.
- **Total raised**: only a figure a source states as the total ("has raised €36M to date"). **Never add rounds together yourself.** No stated total → leave `totalRaised` out (the slide shows "Not disclosed").
- **Last round**: as for funding alerts (amount and currency as stated, stage, lead, announcement date). If we posted a FUNDING ALERT on it, link its post id (`fundingAlert`): the build checks the round against the funding log.
- **Hook**: a real event within the last 30 days, with its own source (round, launch, expansion, notable customer, partnership, award). No recent, sourced hook → skip.
- **Company claims**: the problem, how the product works, the business model, traction and customer lists often come only from the company's marketing. Use an independent source where one exists; otherwise the text must attribute it ("the company says", "according to <Company>"). Unverifiable metrics ("10x faster", "used by thousands") → leave out.
- **Competitors**: only names a source gives as competitors. Never add your own list.
- **Disclosure**: ask (or check the project notes) whether Roads2Rome, VentureFit Lens or the channel has any relationship with the company (client, advisor, investor, partner). Any relationship → `relationship: true` with a plain disclosure text. **Paid placements are not allowed: skip.**

### Developments and stats (TECH PULSE)

The usual mistakes are the **status of a rule**, the **date of the development** and **stats taken from coverage instead of the original report**.

- **Source types** in tech pulse files: `official` (a regulator, government, legislature, standards body or other official body), `company` (a company's own announcement or pricing page), `report` (the **original** research report) and `media`. At least 2 sources, at least one of them primary (official, company or report).
- **Status** (regulation, policy, standards), from the official text or the body's own page, never from a headline:
  - `proposed`: a proposal, draft, consultation or bill not yet passed. A provisional political agreement is still `proposed`.
  - `adopted`: formally adopted, passed, signed into law or published (e.g. in the EU Official Journal), but its obligations don't apply yet (or no date is set).
  - `in-force`: the obligations apply now. EU acts often "enter into force" weeks after publication but "apply" months or years later: the status follows when obligations **apply**. Record `effectiveDate` (with its source) only if a source states it.
- **Date**: the date of the development itself (proposal tabled, rule adopted, price cut announced), not the article date.
- **Stats**: every figure from the **original** source: the report itself, the regulator, the company. An article quoting a report is a lead to find the report, not a source for the number. Can't reach the original → drop the stat. Check the figure, unit, currency and the period it describes (`asOf`). Never convert currencies or compute figures (no "17 months until it applies").
- **Who is affected / implications**: who is affected is fact (sourced, claims attributed); what it means for investors and founders is analysis and goes in `implications`.
- **Not a development**: a product launch or feature update with no market implication → skip.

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

For a deal:

```
<Acquirer> / <Target> (or <Company>): CONFIRMED | REPORTED | SKIPPED (<reason>)
- Deal type / status: <as stated> (<source>)
- Value: <as stated, exact wording> → figure type <dealValue | amountRaised | valuation | undisclosed> (<source>)
- Parties / HQs: <…> (<source>)
- Announced: <date>; expected close / listing date: <…> (<source>)
- Rationale: <stated reason> (<source>)
- Sources: tier 1: <…>; tier 2: <…>
- Conflicts / open points: <none or details>
```
For a fund:

```
<Firm> <Fund>: CONFIRMED | REPORTED | SKIPPED (<reason>)
- Size type: <exact wording from the source> → <target | first-close | final-close | hard-cap | commitment> (<source>)
- Size: <as stated, or undisclosed> (<source>)
- Firm / type / HQ: <…> (<source>)
- Focus (stages, sectors, regions, ticket size): <…> (<source>)
- Announced: <date>; close date: <date or not stated> (<source>)
- People / LPs / previous fund: <names or not stated> (<source>)
- Sources: tier 1: <…>; tier 2: <…>
- Conflicts / open points: <none or details>
```

For a tech pulse:

```
<Topic>: CONFIRMED | SKIPPED (<reason>)
- What changed / who / when: <…> (<source>; article date if different)
- Status (rules): <exact wording from the official source> → <proposed | adopted | in-force>; applies from: <date or not stated> (<source>)
- Key stats: <value, unit/currency, asOf> → <original source> (each; coverage that pointed to it, if any)
- Who is affected: <…> (<source>)
- Commercial / investment effect: <one sentence, analysis>
- Sources: primary: <…>; media: <…>
- Conflicts / open points: <none or details>
```

For a startup spotlight:

```
<Company>: CONFIRMED | SKIPPED (<reason>)
- Hook: <type, what happened, date> (<source>)
- Founded: <year> (<source>; conflicts if any)
- Founders / roles: <names (roles)> (<source>)
- HQ: <city, country> (<source>)
- Total raised: <as stated, or not stated> (<source>); last round: <stage, amount, date, lead> (<source>; funding alert <post id> if linked)
- Problem / solution / business model: <independent or company-only → attributed> (<source>)
- Traction / customers / competitors: <as stated or none> (<source>)
- Disclosure: <none, or the relationship>
- Sources: company: <…>; independent: <…>
- Conflicts / open points: <none or details>
```
