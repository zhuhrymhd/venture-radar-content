# How to use this repo

A step-by-step guide for running Tech & Venture Radar's Instagram carousels with Claude Code. No coding needed: you type plain sentences, Claude Code does the rest.

---

## 1. What this repo does

You ask Claude Code for a post, for example "Make today's funding alerts". Claude Code searches the news and checks every fact against the original sources. The code then builds the slides and the caption, checks them against the channel's rules (sources, numbers, wording, text that fits), renders the carousel as short videos, and logs the post so it is never made twice. **Nothing is ever posted to Instagram automatically.** You review every post and upload it yourself.

---

## 2. One-time setup

1. **Install Node.js version 24** from [nodejs.org](https://nodejs.org) (Node runs the code; the version is written in the `.nvmrc` file).
2. **Install Claude Code**: follow [claude.com/claude-code](https://claude.com/claude-code). The desktop app is the easiest.
3. **Get the repo** (a "repo" is the project folder, kept on GitHub). Ask for access to `zhuhrymhd/venture-radar-content`, then in the desktop app choose *Clone repository*, or in a terminal type:
   ```bash
   git clone https://github.com/zhuhrymhd/venture-radar-content.git
   ```
4. **Open the folder in Claude Code** and type: **"Run npm install"** (this downloads the tools the project needs; once only).
5. **First test.** Type: **"Render the Northwind AI sample funding alert"**. After about a minute you get a fictional sample post in `out/sample-funding-alert-northwind-ai/`. Open `contact-sheet.png`: if you see the slides, everything works. Samples never go into the real logs.

---

## 3. Your routine

| When | What |
|---|---|
| **Every weekday** | Funding alerts. Plus deal watch, VC movement and tech pulse when there is news. |
| **Every Monday** | The Week in VC (for the week that just ended). Event Radar (weekly or every other week). |
| **Once a month** | Investor Watch (after the month ends). Market Signal when there is enough evidence. Startup Spotlight as needed. |

Each request ends with a short report: what was made, what was skipped and why.

---

## 4. The nine formats and what to type

Copy the sentence in bold; replace the parts in `<angle brackets>`.

**FUNDING ALERT**: one startup funding round (amount, stage, investors). Daily.
- **"Make today's funding alerts"** (up to 4 rounds from the last 48 hours)
- **"Make a funding alert for `<company>` from `<url>`"**

**DEAL WATCH**: acquisitions, mergers, IPOs, exits. When there is news.
- **"Make today's deal watch"**
- **"Make a deal watch for `<deal>` from `<url>`"**

**VC MOVEMENT**: new VC funds, fund closes, corporate venture arms. When there is news.
- **"Make today's VC movement"**
- **"Make a VC movement post for `<firm>` `<fund>` from `<url>`"**

**TECH PULSE**: one change in technology (a new rule, a price drop, a platform shift) and what it means for investors. When there is news.
- **"Make today's tech pulse"**
- **"Make a tech pulse on `<development>` from `<url>`"**

**STARTUP SPOTLIGHT**: a profile of one interesting company with recent news. As needed.
- **"Make a startup spotlight"** (Claude Code suggests a company)
- **"Make a startup spotlight on `<company>`"**

**THE WEEK IN VC**: recap of the week's rounds we covered. Mondays.
- **"Make the Week in VC for last week"**

**EVENT RADAR**: tech and VC events in the next six weeks.
- **"Make the event radar for the next 6 weeks"**

**INVESTOR WATCH**: the most active investors of the month, from our own logs. Monthly.
- **"Make this month's investor watch"** (uses the last complete month)
- **"Make the investor watch for `<month>` for Europe"** (or "for AI", etc.)

**MARKET SIGNAL**: one investment theme that is growing in the rounds we track. Only when the data supports it.
- **"Make a market signal"** (Claude Code looks for a theme)
- **"Is `<theme, e.g. AI for compliance>` drawing more rounds?"**

Each request builds and renders the post. To check a post before rendering, add **"build only, don't render yet"**.

---

## 5. Finding and reviewing the results

Every post lands in its own folder: `out/<post-id>/` (the post id looks like `2026-12-10-funding-alert-northwind-ai`).

- `slide-01.mp4`, `slide-02.mp4`, …: the carousel slides, in order
- `cover.png`: the first slide as a picture
- `contact-sheet.png`: all slides on one page, for a quick look
- `caption.txt`: the Instagram caption, ready to paste

**Review checklist** (two minutes per post):
- [ ] Names, amounts, dates and investors match the sources listed at the end of the caption.
- [ ] Opinion is only on the "Analysis" slide and after "Our read:" in the caption.
- [ ] No typos; company names spelled as the company writes them.
- [ ] The contact sheet looks right: nothing cut off, the right logo, slides in a sensible order.

Want a change? Just say it: "Shorten the analysis on the Northwind post", "Use the company's press release as the source".

---

## 6. Posting on Instagram

1. Create a new post and select **all slide MP4s in order** (`slide-01`, `slide-02`, …) as one carousel.
2. Paste the text of `caption.txt`.
3. Publish.
4. Back in Claude Code, type: **"Mark `<post-id>` as published"**. This records the date in the log (only needed for formats with a log; Claude Code tells you if there is none).

---

## 7. When Claude Code says no (and that's good)

The rules protect the channel's credibility. Claude Code will refuse or skip:

| What | Why | What to do |
|---|---|---|
| **Unverified news** | Rumours and single unclear sources are never published. | Wait for an official announcement, or send a better source: "Here is the company's press release: `<url>`". |
| **A duplicate** | The same round, deal, fund or topic was already posted recently. | Nothing, unless it's a real update (e.g. a deal completed): "This is an update because `<reason>`". |
| **Too little data for a recap** | The Week in VC needs 3+ rounds; Investor Watch needs 10+ rounds in the month. | Skip that week or month. Thin posts are never padded. |
| **No market signal** | A theme needs 8+ matching rounds and a log long enough to compare with the period before (about two months). | Try again later; the log grows with every funding alert. |
| **Paid placements** | Spotlights can't be paid for. | Not negotiable. Any relationship with a company must be disclosed. |

---

## 8. Troubleshooting

Copy the error into Claude Code and ask **"What does this mean and how do we fix it?"** The most common ones:

- **"Text does not fit"**: a headline or sentence is too long for the slide. Ask: "Shorten it so it fits."
- **"Missing source" / "needs an official source"**: a fact has no source behind it. Ask: "Find the official source, or drop that fact."
- **"Already posted" / duplicate**: see section 7. If it's a genuine update, say why.
- **"Needs an FX file"**: a recap mixes currencies (€, $, £) and needs the official exchange rates. Ask: "Add the ECB exchange rates for that date."
- **"Caption has N words"**: captions must be 50–100 words. Ask: "Fix the caption length."
- **Anything else**: "Something went wrong with `<post>`, please check and fix."

---

## 9. Settings to fill in once

- **Instagram handle**: until it's set, the last slide has no "Follow @…" line. Type: **"Set the Instagram handle to @`<handle>`"**.
- **Logo**: put the files in the `public/logo/` folder, ideally `logo-light.svg` (for dark slides) and `logo-dark.svg` (for white slides), then type: **"Use the logo files in public/logo"**. Until then a text wordmark is shown.
