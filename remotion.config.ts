// Remotion CLI / Studio configuration.
// Applies to `npx remotion studio` and `npx remotion render`, not to programmatic
// renders via @remotion/renderer (scripts/ will pass options explicitly).
// Docs: https://www.remotion.dev/docs/config

import { Config } from "@remotion/cli/config";

Config.setEntryPoint("./src/index.ts");
Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);
Config.setCodec("h264");
// Instagram-friendly pixel format.
Config.setPixelFormat("yuv420p");
