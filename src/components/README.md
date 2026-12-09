# components/ (step 3)

Reusable building blocks used by templates. Each one reads its styling from `src/brand/tokens.ts`.

Planned:
- **Headline**: big serif headline (88–110px) where one key phrase can be turquoise.
- **Body / Subhead / Label**: Inter text blocks that follow the type scale.
- **Highlight**: a solid turquoise block behind one key phrase.
- **Logo**: small channel logo, placed top-left on slide 1 only.
- **Data blocks**: big number + label, simple bar/compare charts using `chartSeries`.
- **SourceLine**: small muted source credit.
- **SafeArea**: wrapper that enforces the safe zones for the active canvas.

Components must be canvas-agnostic (carousel now, reel later). Take the canvas or safe zone as a prop or from context; never hard-code 1080x1350.
