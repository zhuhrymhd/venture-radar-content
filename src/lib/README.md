# lib/

Small framework-agnostic helpers shared across the project.

- `random.ts`: seeded random (`createRng`, `range`, `pick`, `gaussian`…). Never use `Math.random()` in compositions.
- `loop.ts`: seamless-loop helpers (`loopPhase`, `osc`, `fract`).
- `timing.ts`: frame/second conversion.
- `color.ts`: hex → rgba, `clamp`, `smoothstep`.
- `motion.ts`: **all animation timing** (`motion`, `progress`, `entranceStyle`). Tune globally here.
- `money.ts`: `formatMoney({ amount, currency })` → €25M / $1.2B / AED 50M, plus count-up formatting.

Planned: `content.ts` (load and validate content JSON).
