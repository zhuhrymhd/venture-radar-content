---
name: vc-movement
description: Produce VC MOVEMENT carousels for Tech & Venture Radar end to end (new VC funds, fund closes, new corporate VC arms, institutional or sovereign commitments to tech investing; research, verify, write data files, build, review, render). Use when asked for VC movement, new funds, fund closes, fundraising by VC firms, corporate venture arms, LP or sovereign tech commitments, or a fund post for a specific firm or URL. Output is for human review only; never publishes.
---

# VC movement

Turns recent, verified fund announcements into rendered carousels plus captions in `out/<post-id>/`. Read `AGENTS.md` first (editorial rules and the "VC MOVEMENT format" section): it defines every data field and rule this skill relies on. Verification follows the **verify-sources** skill, section "Funds".

**Never publish or schedule anything to Instagram or any social platform**, even if a tool for it is available. The output is for human review.

Each fund announcement is its own post. Funding rounds raised by startups stay in FUNDING ALERT; acquisitions, IPOs and exits stay in DEAL WATCH.

## Workflow

### 1. Scope

- **Dates**: fund announcements in the **last 48 hours**, or the range the user gives. A single firm/URL request skips the search and starts at step 5.
- **What counts**: a VC firm launching or closing a fund (target, first close, final close, hard cap); a company launching a corporate VC arm or a new CVC fund; a sovereign, pension or other institutional investor committing a stated sum to technology or venture investing (a programme, a fund-of-funds, a mandate).
- **What doesn't**: a startup's funding round (FUNDING ALERT), M&A and exits (DEAL WATCH), general AUM figures, funds with no technology or venture focus, "plans to raise" without a fund being launched.
- **Regions**: firms or focus in Europe, North America and the Middle East first. Others (`other`, `global` focus) only if exceptionally significant.

### 2. Find candidates

Search the web, in this order of preference:
1. Official announcements: the firm's own site or LinkedIn post, press-release wires, LP announcements (e.g. a sovereign fund or the European Investment Fund naming its commitment), regulator filings (SEC Form D, fund registration notices).
2. Reputable financial and tech media.
3. Regional VC and startup press (Europe, Middle East).

Useful searches: `final close fund <month year>`, `first close venture fund`, `launches $ fund seed`, `new corporate venture capital arm`, `commits to venture capital fund of funds`, `Form D venture fund`. Collect: firm, fund name, size, **what the size measures**, date, URL. Search results are leads, not facts.

### 3. Dedupe

For each candidate:
- Search `data/fund-log.csv` for the firm and fund (case-insensitive) and `data/funds/` for a data file with the firm + fund slug.
- Same firm, same fund and **same size type** already covered → skip as **duplicate**.
- Same fund, **new size type** (first close → final close, target → first close) → a valid update: post it, and set `"isUpdate": true` with an `"updateReason"` (e.g. "Final close after the first close posted on 4 Dec 2026"). `fund:build` lists the earlier post.
- The build enforces this: same firm + fund + size type within **180 days** fails without `isUpdate`.

### 4. Select

Up to **3 per day**, ranked by: fund size, firm significance (well-known managers, a country's largest fund, a sovereign or major corporate), new focus areas (a first fund for a sector or region, a new CVC arm), and region. These are **targets, not quotas**: fewer is fine. A small fund with an undisclosed size is usually too weak unless the firm is notable. Never use weak or unverified news to fill a slot.

### 5. Verify

Apply **verify-sources** (section "Funds") to each selected announcement. The key checks are the **size type** and **target vs closed**:
- "targeting €300M", "aims to raise" → `target`, never a close. "First close of €120M" → `first-close` (the €120M, not the target). "Final close", "closed at", "oversubscribed final close" → `final-close`. "Hard cap of €400M" → `hard-cap`. A sovereign or corporate "commits $1B" → `commitment`; a corporate putting its own balance-sheet money into a new venture arm is usually a `commitment`, not a `target` (a target means outside LPs are still being raised from).
- The size is the figure for **that** size type. Not stated → `"size": "undisclosed"`. Never convert currencies.
- People (partners / GPs) and LPs only if a source names them; previous fund only with a source. Leave them out rather than guessing.

Anything that fails is skipped, with the reason recorded (rumour, unverified, size type unclear, conflicting without an official source, out of scope). Keep the verification notes for the report.

### 6. Write the data file

`data/funds/<YYYY-MM-DD>-<slug>.json`: the date is **today** (the post date); the slug is the **firm name + fund name**, slugified (`alder-peak-ventures-fund-iii`; the fund name alone when it already starts with the firm name: `corvane-energy-ventures`). Use `data/funds/sample-alder-peak-ventures-fund-iii.json` (final close), `sample-qamar-capital-fund-i.json` (first close, LPs, analysis) and `sample-corvane-energy-ventures.json` (corporate VC, commitment) as shape references, but never copy `"sample": true` into a real file.

Copy rules (all in AGENTS.md):
- `copy.headline`: factual, one `[[accent]]`, names and figures via `{{firm}}`, `{{fund}}`, `{{size}}` only, no hype words. The wording matches the size type, and the build enforces it on the headline, statement and highlight: "raised" / "raises" / "closes" / "secured" only for a first or final close; "commits" only for a commitment; and a headline that shows `{{size}}` must say what the figure is: "targeting" (target: "{{firm}} launches a fund targeting [[{{size}}]]"), "first close", "closes" / "raised" (final close), "hard cap", "commits" (commitment). "Launches a [[{{size}}]] fund" fails for a target. Reported funds say "reportedly". No `{{size}}` when undisclosed.
- `firm.type`: `vc`, `cvc` (the corporate parent is the firm), `growth`, `pe`, `sovereign`, `family-office`, `accelerator`.
- `focus`: stages from the fund's own description; sectors from `src/config/sectors.ts`, most defining first (empty = sector-agnostic); regions, or `["global"]`, only as the firm states them; `[]` when no source states a geography (never inferred from the HQ). `ticketSize` only if stated, with its source.
- `announcedDate`: when this size type was first announced. `closeDate { date, source }` only for a first or final close, and only if a source states the date.
- `context.strategy`: the firm's own stated strategy or a quote, attributed ("Jane Doe said …"), with `source`. Optional; it becomes the statement slide body.
- `context.whyItMatters`: 1–2 factual sentences backed by a listed source (`whyItMattersSource`). Otherwise it belongs in `context.analysis` or nowhere.
- `copy.statement` + `copy.highlight`: optional, only with a strategy.

### 7. Build and self-review

```bash
npm run fund:build -- data/funds/<file>.json
```

Fix any error the build reports (it names the field). Then read `out/<post-id>/caption.txt` and `content/<post-id>.json` and check:

- [ ] **Size type** matches the source word for word in meaning; the label under the big number ("Final close", "First close", "Target", "Hard cap", "Commitment") and the caption's first sentence say the same thing.
- [ ] **Target vs closed**: a target or hard cap is never described as raised or closed.
- [ ] Size and currency exactly as stated; "Undisclosed" when no figure was stated.
- [ ] Firm, fund name, HQ, focus, ticket size, dates match the sources. People, LPs and previous fund only if sourced.
- [ ] Strategy is attributed to the firm; analysis only in `context.analysis` ("Our read:" / "Analysis" slide).
- [ ] No banned or hype words; caption main text 50–100 words (both enforced by the build) and reads naturally.
- [ ] Sources line lists every source; `reported` matches the evidence (media only → "reportedly").

### 8. Render

Only for funds that pass the review:

```bash
npm run fund:post -- data/funds/<file>.json
```

This renders `out/<post-id>/` (slides, cover, contact sheet, caption) and adds the row to `data/fund-log.csv` (status `rendered`), which also feeds the "New funds this week" slide of THE WEEK IN VC. Look at `contact-sheet.png` before reporting. Do not commit unless the user asks. After the post is live, a human (or an agent asked to) runs `npm run log:published -- <post-id>`.

### 9. Report back

**Produced**

| Firm · fund | Size (size type) | Focus | Sources | Output |
|---|---|---|---|---|
| Alder Peak Ventures · Fund III | €300M (final close) | Seed, early stage · AI, climate tech · Europe | Alder Peak Ventures announcement; Dutch Venture Monitor | `out/2026-12-10-vc-movement-alder-peak-ventures-fund-iii/` |

**Skipped**

| Candidate | Reason |
|---|---|
| … | rumour / unverified / size type unclear / duplicate / out of scope (funding round, M&A) / too weak / conflicting sources |

Then the verification notes for each produced post (fund format in the verify-sources skill), and anything the human reviewer should double-check.
