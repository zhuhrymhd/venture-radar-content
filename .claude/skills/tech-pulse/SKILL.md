---
name: tech-pulse
description: Produce TECH PULSE carousels for Tech & Venture Radar end to end ("what is changing in technology?": a regulation, policy, standard, platform shift, big cost or capability change or market-structure change with clear commercial and investment implications; research, verify, write the data file, build, review, render). Use when asked for tech pulse, tech trends that matter to investors, a regulation or policy explainer, a cost or capability shift, or a tech pulse post for a specific development or URL. Output is for human review only; never publishes.
---

# Tech pulse

Turns a recent, verified technology development into a rendered carousel plus caption in `out/<post-id>/`. Read `AGENTS.md` first (editorial rules and the "TECH PULSE format" section): it defines every data field and rule this skill relies on. Verification follows the **verify-sources** skill, section "Developments and stats".

**Never publish or schedule anything to Instagram or any social platform**, even if a tool for it is available. The output is for human review.

Each development is its own post. The question is always "what changed, and what does it mean commercially?": the focus is commercial relevance and investment implications, **not** product announcements. Funding rounds stay in FUNDING ALERT, M&A and IPOs in DEAL WATCH, new funds in VC MOVEMENT.

## Workflow

### 1. Scope

- **Dates**: developments from the **last 7 days**, or the range the user gives. A single development/URL request skips the search and starts at step 5.
- **What counts**: a regulation or policy proposed, adopted or coming into force; a technical or industry standard; a platform shift (a major platform changing terms, APIs, distribution or business model); a big cost change (compute, energy, inference, storage prices); a capability change that opens or closes markets; a market-structure change (an antitrust remedy, a dominant player exiting, a new market opening). Each must have a **clear commercial or investment effect** you can state.
- **What doesn't**: plain product launches or feature updates with no market implication, opinion pieces, forecasts without a new event, funding / M&A / fund news (other formats), rumours.
- **Sectors**: the brief's priority sectors first: AI / GenAI (`ai`), enterprise SaaS (`saas`), cybersecurity, fintech, supply chain (`logistics`), deep tech, climate / energy, health (`healthtech`), robotics. Others only if the investment effect is clear (`pulse:build` prints a note).
- **Regions**: Europe, North America and the Middle East first; global if major.

### 2. Find candidates

Search the web, in this order of preference:
1. Primary sources: regulators and governments (European Commission, EUR-Lex, Official Journal, national regulators, SEC, FTC, UK CMA, US Federal Register, Gulf regulators), standards bodies (ISO, IETF, W3C, ETSI, 3GPP), company announcements and pricing pages, and the **original** research reports (IEA, OECD, Eurostat, central banks, named research firms).
2. Reputable financial, tech and policy media.

Useful searches: `regulation adopted <sector> <month year>`, `enters into force`, `Commission proposes`, `price cut inference`, `API pricing change`, `antitrust remedy`, `standard published`. Collect: what changed, who, the date of the change, the status (for rules), the key numbers and their **original** source, and who is affected. Search results are leads, not facts.

### 3. Dedupe

For each candidate:
- Pick a stable **topic slug** (e.g. `eu-ai-act-gpai-obligations`, `inference-price-cut`); search `data/tech-pulse-log.csv` (`topic_slug`) and `data/tech-pulse/` for it and for related slugs.
- Same topic posted in the last **30 days** → skip as **duplicate**, unless something material changed (a proposal adopted, a rule coming into force, a second major price cut): then post it with `"isUpdate": true` and an `"updateReason"`.
- The build enforces this: same topic slug within 30 days fails without `isUpdate`.

### 4. Select

Usually **1 per day** (2 at most), ranked by commercial impact on the channel's audience (founders, tech companies, VCs), breadth (how many companies / how much money is affected), how new it is, and region. These are **targets, not quotas**: none is fine. Never post a development whose investment effect you can't state in a sentence.

### 5. Verify

Apply **verify-sources** (section "Developments and stats") to the selected development. The key checks:
- **Regulation status**: proposed vs adopted vs in force is the most common mistake. A Commission proposal, a draft or a consultation is `proposed`; a regulation formally adopted (e.g. published in the Official Journal, signed into law) is `adopted`; it is `in-force` only once it applies (the date its obligations start). A provisional political agreement is still `proposed`. EU laws often "enter into force" before they "apply": the status is about when obligations apply. Record `effectiveDate` only if a source states it.
- **Dates**: the date of the development itself (proposal tabled, rule adopted, price cut announced), not the article date.
- **Stats**: every number goes into `keyStats` with its **original** source: the report, the regulator or the company, never an article quoting it. If you can't reach the original, drop the stat. Check the figure, unit, currency and the period it describes (`asOf`). Never convert currencies or compute new figures (no "X months until it applies" by hand).
- **Who is affected**: facts from a source; attribute company or regulator claims ("the authority says").

Anything that fails is skipped, with the reason recorded (plain product launch, no market implication, unverified, status unclear, original stat source not found, duplicate). Keep the verification notes for the report.

### 6. Write the data file

`data/tech-pulse/<YYYY-MM-DD>-<topic-slug>.json`: the date is **today** (the post date); the file slug equals `topic.slug`. Use `data/tech-pulse/sample-northbridge-ai-audit-rule.json` (adopted regulation, 3 stats, stats headline) and `sample-inference-price-cut.json` (cost shift, 4 stats) as shape references, but never copy `"sample": true` into a real file.

Rules (all in AGENTS.md):
- **No free-text numbers anywhere** (headline, statement, highlight, development text, who is affected, implications, stat labels): numbers live in `keyStats` and appear as `{{stat1}}` … `{{stat4}}`. Years, dates and digits in names ("GPT-5", "5G", "Article 50") are fine.
- `keyStats`: 2–4, `{ value, kind, currency? (money), unit? (duration), label, source, asOf }`. `kind`: `percent` (12 → 12%), `money` (full amount + currency → €4.2B), `count` (1,200), `multiple` (3.5×), `duration` (18 months). `label` reads after the number ("of EU firms used AI") and is short (it shares a tile). The tile tag is "<asOf> · <source name>" (max 48 characters: keep source names short).
- `development`: `type`, `actor`, `date`, `text` (1–2 factual sentences, the statement slide body), `source`; for regulation / policy / standards also `status` and, when stated, `effectiveDate`.
- Wording must match the status (the build enforces it): a proposal never "adopts", "passes" or is a "new rule", and the headline or statement says "proposed", "proposal", "draft" or "plans"; nothing says "in force" / "takes effect" / "now applies" unless it is in force.
- `whoIsAffected`: facts, `headline` + `body` + `source`.
- `implications`: analysis (opinion): `headline`, `forInvestors`, `forFounders`; each completes "For investors, …" / "For founders, …" (start lowercase), together under 105 characters.
- `sources`: at least 2, at least one primary (`official`, `company` or `report`); `media` for coverage.

### 7. Build and self-review

```bash
npm run pulse:build -- data/tech-pulse/<file>.json
```

Fix any error the build reports (it names the field). Then read `out/<post-id>/caption.txt` and `content/<post-id>.json` and check:

- [ ] It is a development with a stated commercial / investment effect, not a product announcement.
- [ ] **Status** (rules) matches the official source; the slide-1 highlight and the caption's "Status:" line say the same thing.
- [ ] Every number is a key stat with its **original** source; figure, unit, currency and `asOf` match it.
- [ ] Dates are the development's dates, not article dates.
- [ ] Facts (statement, key numbers, who is affected) and analysis ("Analysis" slide, "Our read:") are separate; claims are attributed.
- [ ] **Headlines on fact slides** (the statement slide, "Who is affected") are directly supported by the cited source: no interpretation ("carry the risk", "feel it first", "is getting cheaper") the source doesn't state. If a headline interprets, move the point to the Analysis slide or attribute it ("…, the Commission says").
- [ ] No banned or hype words; caption main text 50–100 words (both enforced by the build) and reads naturally.
- [ ] Sources line lists every source.

### 8. Render

Only for posts that pass the review:

```bash
npm run pulse:post -- data/tech-pulse/<file>.json
```

This renders `out/<post-id>/` (slides, cover, contact sheet, caption) and adds the row to `data/tech-pulse-log.csv` (status `rendered`). Look at `contact-sheet.png` before reporting (key numbers readable, nothing cramped). Do not commit unless the user asks. After the post is live, a human (or an agent asked to) runs `npm run log:published -- <post-id>`.

### 9. Report back

**Produced**

| Development | Type (status) | Key numbers | Sources | Output |
|---|---|---|---|---|
| Northbridge AI audit rule | Regulation (adopted, applies from 1 May 2028) | 41% · €1.2B · 3,400 | Northbridge Digital Authority; Halden Research | `out/2026-12-10-tech-pulse-northbridge-ai-audit-rule/` |

**Skipped**

| Candidate | Reason |
|---|---|
| … | product launch, no market implication / unverified / status unclear / original stat source not found / duplicate / out of scope |

Then the verification notes (development format in the verify-sources skill), and anything the human reviewer should double-check.
