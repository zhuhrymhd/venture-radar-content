# background/ (step 2)

The procedural background engine for dark hero slides.

What will go here:
- A deterministic, seeded animated background (deep navy base, subtle motion in brand tones). No stock footage, no AI imagery.
- A Remotion composition that renders it as a seamless loop.
- Output: `public/backgrounds/bg-loop.mp4`. Every dark slide plays this shared file, so we don't re-render the background for each post.

Rules: the same seed must always give the same frames. Colours come from `src/brand/tokens.ts` only.
