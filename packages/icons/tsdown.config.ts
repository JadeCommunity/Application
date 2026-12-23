import { fileURLToPath } from "node:url";

import { defineConfig } from "tsdown";

export default defineConfig({
	entry: "src/index.ts",
	platform: "neutral",
	dts: true,
	// The application imports the font as `@jade/icons/lucide.woff2`, which registers the family that Icon names.
	copy: fileURLToPath(import.meta.resolve("lucide-static/font/lucide.woff2")),
});
