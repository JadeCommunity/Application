import type { ThemeKind } from "./theme";

import { platform } from "nsh";

/** Reads the appearance that the system has now. */
export type SystemAppearanceReader = () => Promise<ThemeKind | undefined>;

/**
 * Asks macOS for its appearance, which takes about 10 ms. NSH only tells the one that the application shows. It gives
 * nothing on another system, or when macOS does not answer.
 */
export const readSystemAppearance: SystemAppearanceReader = async () => {
	if (platform.os !== "macos") return undefined;

	try {
		const { code, stdout } = await process.run("/usr/bin/defaults", ["read", "-g", "AppleInterfaceStyle"], {
			timeoutMs: 500,
		});

		// The setting does not exist while the system is light, and the command then ends with 1.
		if (code === 1) return "light";

		return code === 0 && stdout.trim() === "Dark" ? "dark" : undefined;
	} catch {
		return undefined;
	}
};
