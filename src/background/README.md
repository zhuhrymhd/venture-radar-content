# background/

The procedural background engine for dark hero slides, and the component templates use to play it.

| File | What it does |
|---|---|
| `NetworkBackground.tsx` | Draws the scene per frame on a Canvas 2D. Source of the MP4s. |
| `scene.ts` | Builds all particles from a seed and computes motion per frame (pure data, no DOM). |
| `draw.ts` | Draws the layers: gradient + navy haze → far bokeh → hero glow + beams → emissive layer (lines, nodes, streaks) + bloom → near glows → grain. |
| `sprites.ts` | Cached soft sprites (glow, bokeh, core, beam), bloom buffers and static grain. |
| `palette.ts` | Background colours, derived from brand tokens. |
| `config.ts` | Loop length (30s), asset paths, default seed. |
| `BackgroundLoop.tsx` | **What templates use.** Plays the rendered MP4 looped, with offset/zoom/pan and a text-side overlay. |
| `BackgroundTextTest.tsx` | Preview only: background + sample text, for a readability check. |

## Rules

- Deterministic: all randomness comes from `src/lib/random.ts` with a seed.
- Seamless: every moving value is a periodic function of θ = frame / loopFrames · 2π with integer harmonics. `speed` scales path size, not frequency, so the loop stays closed.
- Why Canvas 2D (not three.js): the scene is flat 2D, additive `lighter` blending is native, cached sprites give cheap depth blur, and it renders fast and identically in headless Chrome without WebGL.

## NetworkBackground props

`seed`, `loopSeconds` (30), `density` (1), `speed` (1), `glow` (1), `bloom` (1), `grain` (1), `streaks` (1), `beams` (2), `palette`, `focus` (`"right"` | `"center"` | `"left"`).

## Look

- **Hero cluster:** about 46 nodes in a Gaussian cluster on the focus edge, bright, with short links and a soft glowing core.
- **Field network:** about 52 nodes elsewhere, dimmer, with longer links. A pair links when it is closer than the mean of both nodes' reach, and line opacity fades to 0 at that distance, so lines never pop.
- **Bloom:** the emissive layer is downsampled to 1/4 and 1/8, blurred, and added back with `lighter`. Bright nodes and line crossings glow.
- **Haze:** `#1B448C` (navy token) at low opacity behind the cluster. The opposite top corner gets a dark vignette.

## Re-rendering

Normally not needed. Agents reuse the committed MP4s. If the engine changes:

```bash
npm run render:backgrounds            # both
npm run render:backgrounds -- --only=4x5 --crf=16
```
