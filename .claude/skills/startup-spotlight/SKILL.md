---
name: startup-spotlight
description: Produce STARTUP SPOTLIGHT carousels for Tech & Venture Radar end to end (a factual profile of one interesting technology company with a real, recent hook; research, verify, attribute company claims, check disclosure, write the data file, build, review, render). Use when asked for a startup spotlight, a company profile, "who should investors watch", or a spotlight on a specific company or URL. Output is for human review only; never publishes.
---

# Startup spotlight

Turns one verified company profile into a rendered carousel plus caption in `out/<post-id>/`. Read `AGENTS.md` first (editorial rules and the "STARTUP SPOTLIGHT format" section): it defines every data field and rule this skill relies on. Verification follows the **verify-sources** skill, section "Startup profiles".

**Never publish or schedule anything to Instagram or any social platform**, even if a tool for it is available. The output is for human review.

A spotlight answers: What problem does the company solve? What technology or business model? Who founded it? Where is it based? Has it raised capital? Which markets does it serve? Why should the investment community pay attention? It is **editorial, never advertising**: company claims are attributed, superlatives are rejected, relationships are disclosed, and **paid placements are not allowed at all**. Each spotlight is its own post.

## Workflow

### 1. Pick candidates

- **A real, recent hook is required**: something that happened in the **last 30 days** and has its own source: a funding round, a product launch, an expansion, a notable customer, a partnership, an award. No hook, no spotlight.
- **Start from our own log**: recent rows in `data/funding-log.csv` are verified rounds and natural hooks (link the alert's post id in `funding.lastRound.fundingAlert`).
- **Prefer companies the investment community would find genuinely interesting**: a new category, strong traction confirmed by others (customers, partners, investors), notable founders or investors. Not just the biggest round.
- **Regions**: Europe, North America and the Middle East first.
- **Avoid repeats**: check `data/spotlight-log.csv` and `data/spotlights/`. The same company can't be spotlighted again within 12 months unless `"isUpdate": true` with an `"updateReason"` (the build enforces it).

### 2. Research

For each candidate collect, with a URL for every fact: the hook; founding year; founders and roles (and backgrounds, if stated); HQ; what problem it solves and how the product works; how it makes money; traction (named customers, metrics, partnerships); total raised and the last round; markets (regions or countries) and sectors; competitors **only if a source names them**. Look for at least one source that isn't the company's own (an investor or customer announcement, a registry, reputable media).

### 3. Verify

Apply **verify-sources** (section "Startup profiles"). The usual mistakes:
- **Founder names and roles**: from the team page or a registry; check spelling and current titles.
- **Founding year**: registry or company site; media often give the launch year.
- **Total raised**: only a stated total; never add rounds yourself. No total → leave `totalRaised` out ("Not disclosed").
- **Company claims**: anything only the company says (problem, product, model, traction) is attributed in the text ("the company says"). Unverifiable marketing metrics are left out.

### 4. Check disclosure

Ask the user (or check the project notes) whether Roads2Rome, VentureFit Lens or the channel has any relationship with the company: client, advisor, investor, partner, anything. If so: `"disclosure": { "relationship": true, "text": "Roads2Rome advised <Company> on its 2026 seed round." }` (it appears on the Outro and in the caption). If unsure, say so in the report instead of guessing. **A paid or sponsored placement → skip the company and tell the user.**

### 5. Write the data file

`data/spotlights/<YYYY-MM-DD>-<company-slug>.json`: the date is **today** (the post date). Use `data/spotlights/sample-lumora-health.json` (funding hook, total raised, linked funding alert) and `sample-sabkha-labs.json` (customer hook, no total, disclosure) as shape references, but never copy `"sample": true` into a real file.

Copy rules (all in AGENTS.md):
- `copy.headline`: factual, one `[[accent]]`, e.g. "Meet {{company}}, the software [[putting urgent scans first]]"; placeholders `{{company}}`, `{{totalRaised}}`; no typed figures, no hype words, **no unattributed superlatives** ("leading", "best", "first", "only", "unique", "world-class", "fastest-growing").
- `copy.statement`: the problem in one line; `copy.highlight` optional.
- `hook.highlight`: the hook in a few words ("Series A, December 2026"); no typed amounts. `hook.text`: one factual sentence, except for funding hooks (the round sentence is built from `funding.lastRound`).
- `problem`, `solution` (≤ 75 characters, a full sentence), `businessModel`: short, factual, each with its source; attributed when the source is the company.
- `context.whyWatch`: **opinion**, clearly ours: why investors should pay attention. It becomes the "Analysis" slide and "Our read:".
- Founder `background` and `employees` go on the slides, not in the caption: a sourced background adds the "Founders" slide (role, name, background, team size); the caption names founders by name and role only.
- Leave optional fields out rather than guessing (`employees`, `traction`, `competitors`, founder `background`).
- The caption stays within 120 words: it doesn't need every fact, because the slides carry the detail. If it's too long, shorten the texts or drop traction facts / competitors from the caption's data, not the facts from the slides.

### 6. Build and self-review

```bash
npm run spotlight:build -- data/spotlights/<file>.json
```

Fix any error the build reports (it names the field: hook age, attribution, disclosure, superlatives, caption length, funding-alert mismatch). Then read `out/<post-id>/caption.txt` and `content/<post-id>.json` and check:

- [ ] It answers the seven questions (problem, technology / model, founders, HQ, capital, markets, why watch).
- [ ] It reads as journalism, not a brochure: no praise, no superlatives, company claims attributed, analysis only in `whyWatch`.
- [ ] Founders, roles, founding year, HQ, total raised and last round match the sources exactly.
- [ ] The hook is recent (≤ 30 days) and sourced; a linked funding alert matches.
- [ ] Disclosure is right (none, or the relationship stated plainly); no paid placement.
- [ ] Caption main text 50–120 words (enforced) and reads naturally; sources line complete.

### 7. Render

Only for spotlights that pass the review:

```bash
npm run spotlight:post -- data/spotlights/<file>.json
```

This renders `out/<post-id>/` (slides, cover, contact sheet, caption) and adds the row to `data/spotlight-log.csv` (status `rendered`). Look at `contact-sheet.png` before reporting (text that doesn't fit fails the render: shorten it). Do not commit unless the user asks. After the post is live, a human (or an agent asked to) runs `npm run log:published -- <post-id>`.

### 8. Report back

**Produced**

| Company | Hook | Raised to date | Disclosure | Sources | Output |
|---|---|---|---|---|---|
| Lumora Health | Series A, 2 Dec 2026 | €36M | none | Lumora Health press release; Brightwater Ventures; Health Systems Review | `out/2026-12-11-startup-spotlight-lumora-health/` |

**Skipped**

| Candidate | Reason |
|---|---|
| … | no recent hook / spotlighted in the last 12 months / only company sources / founders or total unverifiable / paid placement / relationship unclear / not interesting enough |

Then the verification notes for each produced post (spotlight format in the verify-sources skill), and anything the human reviewer should double-check (especially disclosure).
