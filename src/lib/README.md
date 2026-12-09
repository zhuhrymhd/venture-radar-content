# lib/

Small framework-agnostic helpers shared across the project.

Planned:
- `random.ts`: seeded random (deterministic, so renders are reproducible). Never use `Math.random()` in compositions.
- `timing.ts`: frame/second conversion, slide durations, easing presets.
- `text.ts`: helpers to split a headline into normal and highlighted phrases.
- `content.ts`: loading and validating content JSON.
