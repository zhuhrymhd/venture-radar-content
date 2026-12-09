---
name: event-radar
description: Produce the EVENT RADAR carousel for Tech & Venture Radar (find tech, startup and VC events in Europe, North America and the Middle East for the next 6 weeks, verify each on the organizer's own site, write the data file, build, review, render). Use when asked for the event radar, upcoming startup or VC events, or "events for the next 6 weeks". Output is for human review only; never publishes.
---

# Event radar

Lists upcoming events founders, tech executives and investors should know about. Read `AGENTS.md` first ("EVENT RADAR format" section). Verification follows the **verify-sources** skill, with the stricter event rule below.

**Never publish or schedule anything to Instagram or any social platform**, even if a tool for it is available. The output is for human review.

## Workflow

### 1. Scope

- **Window**: events **starting after today and within the next 6 weeks** (42 days). The build rejects anything outside it.
- **Regions**: Europe, North America, Middle East (`europe`, `north-america`, `middle-east`).
- **Kind**: tech, startup and VC events: founder and investor summits, major tech conferences, demo days with public registration, sector conferences (AI, fintech, climate, security…). Skip webinars, vendor sales events, private dinners and anything without public registration.
- **Count**: 3–12 events. Aim for 6–10 strong ones; fewer is fine. Never pad with weak events.

### 2. Find candidates

Search event listings, ecosystem calendars, tech media "events to watch" pieces and organizer sites. **Listing sites are leads, not sources.**

### 3. Verify each event on the organizer's own site

For every candidate, open the **organizer's own website** (or its official registration page) and confirm:
- the exact **name**,
- **start and end dates** (local dates as published; multi-day = first to last public day),
- **city and country** (in-person; skip online-only events),
- a working **registration or info link** (this becomes `officialUrl`),
- the **organizer** name.

Rules:
- Only a listing site, aggregator or social post → **skip as unverified**.
- Dates on the organizer site conflict with other pages → trust the organizer site; if it's itself unclear ("dates TBC") → skip.
- Postponed or cancelled notice → skip.
- Record `verifiedOn` (today) and the organizer page as the event's source.

### 4. Classify

- `audience`: `founders`, `investors`, `tech executives`, or `mixed` (use the organizer's own description of who it's for; `mixed` when it targets several equally).
- `region`: from the country.

### 5. Write the data file

`data/events/<YYYY-MM-DD>-radar.json` (date = post date = today). Shape: `data/events/sample-radar.json`, without `"sample"` and `"postDate"`.

```json
{
  "events": [
    {
      "name": "…", "startDate": "2027-01-13", "endDate": "2027-01-14",
      "city": "Stockholm", "country": "Sweden", "region": "europe", "audience": "founders",
      "organizer": "…", "officialUrl": "https://organizer.example/register",
      "sources": [{ "name": "<Event> website", "url": "https://organizer.example/…", "date": "<today>" }],
      "verifiedOn": "<today>"
    }
  ]
}
```

Optional `"intro"`: one factual sentence for the caption (≤ 200 characters, no hype). Event names are written exactly as the organizer writes them.

### 6. Build and self-review

```bash
npm run events:build -- data/events/<file>.json
```

Fix any error (it names the event and field). Then check `out/<post-id>/caption.txt` and `content/<post-id>.json`:
- [ ] Every event's dates, city and link match the organizer site.
- [ ] Sorted by date; pages read well (up to 4 per slide).
- [ ] Caption ≤ 150 words, one line per event, "Official links: link in bio".
- [ ] No hype in the intro.

### 7. Render

```bash
npm run events:post -- data/events/<file>.json
```

Output: `out/<date>-event-radar/` (slides, cover, contact sheet, caption). Look at `contact-sheet.png`. The `officialUrl`s go in the link-in-bio page: list them in the report. Do not commit unless asked.

### 8. Report back

**Produced**

| Event | Dates | City | Audience | Verified on |
|---|---|---|---|---|

Output folder, contact sheet path, and the official links for the bio.

**Skipped**

| Event | Reason |
|---|---|
| … | only on a listing site / dates TBC / online only / outside 6 weeks / cancelled / out of scope |
