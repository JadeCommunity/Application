import { fileURLToPath } from "node:url";

import { defineConfig } from "tsdown";

export default defineConfig({
	entry: ["src/index.ts", "src/names.ts"],
	platform: "neutral",
	dts: true,
	// The application imports the font as `@jade/icons/lucide.woff2`, which registers the family that Icon names.
	// It reads the catalogue as a file, only when a person chooses an icon.
	copy: [fileURLToPath(import.meta.resolve("lucide-static/font/lucide.woff2")), "src/catalogue.json"],
});
