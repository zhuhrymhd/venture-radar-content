# lib/

Small framework-agnostic helpers shared across the project.

- `random.ts`: seeded random (`createRng`, `range`, `pick`, `gaussian`…). Never use `Math.random()` in compositions.
- `loop.ts`: seamless-loop helpers (`loopPhase`, `osc`, `fract`).
- `timing.ts`: frame/second conversion.
- `color.ts`: hex → rgba, `clamp`, `smoothstep`.

Planned: `text.ts` (split a headline into normal/highlighted phrases), `content.ts` (load and validate content JSON).
