# formats/ (step 5)

Editorial formats. A format turns a content JSON (from `content/`) into an ordered list of slides (templates + props) and registers a composition.

Planned formats:
- **FUNDING ALERT**: one funding round (company, amount + currency, stage, investors, date, source).
- **WEEK IN VC**: weekly roundup of notable rounds.
- **EVENT RADAR**: upcoming events for founders and investors.
- More to come.

Each format will have:
- a content schema (with validation, including the required `sources` array),
- a slide-sequence builder,
- an example JSON in `content/`.

Note: "format" here means editorial format. Canvas sizes (carousel, reel) live in `tokens.canvas`.
