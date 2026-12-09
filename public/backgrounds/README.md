# public/backgrounds/

Shared background loops for dark slides, rendered from `src/background/NetworkBackground.tsx`.

| File | Canvas | Length |
|---|---|---|
| `bg-loop-4x5.mp4` | 1080×1350 (carousel) | 30s @ 30fps, seamless |
| `bg-loop-9x16.mp4` | 1080×1920 (reel, later) | 30s @ 30fps, seamless |

H.264, yuv420p, bt709, CRF 16. These files are committed: they are the shared asset templates play via `<BackgroundLoop>`. Don't edit them by hand. Re-render with `npm run render:backgrounds`.
