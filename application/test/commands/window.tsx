import "@jade/icons/lucide.woff2";

import type { Command } from "../../src/commands/registry";

import { puzzleIcon } from "@jade/icons";
import { host, mount, signal, Text } from "nsh";
import { Window } from "nsh/desktop";

import { Application } from "../../src/application";
import { commandRegistry } from "../../src/commands/registry";
import { listenToLinks } from "../../src/links/system";
import { openPreferences } from "../../src/preferences/state";
import { sessions } from "../../src/sessions/fixtures";

/** A command as a test sends it. */
export type SentCommand = Pick<Command, "identifier" | "group" | "shortcut"> & {
	label: string;
	unavailable?: boolean;
};

const outcome = signal("");
const removals = new Map<string, () => void>();

// The test registers commands in the running window, in the place of the plugins.
host.on<SentCommand>("register", ({ label, unavailable, ...command }) => {
	try {
		const remove = commandRegistry.register({
			...command,
			icon: puzzleIcon,
			label: () => label,
			available: () => !unavailable,
			run: () => outcome.set(`Ran ${command.identifier}`),
		});

		removals.set(command.identifier, remove);
	} catch (error) {
		outcome.set(String(error));
	}
});

host.on<string>("remove", (identifier) => removals.get(identifier)?.());

const preferences = await openPreferences("Default");

mount(() => (
	<Window id="main" title="Jade" titleBar={{ style: "hidden", controlsOffset: { x: 16, y: 19 } }}>
		<Application profile="Default" sessions={sessions} preferences={preferences} listenToLinks={listenToLinks} />
		<Text>{outcome()}</Text>
	</Window>
));
