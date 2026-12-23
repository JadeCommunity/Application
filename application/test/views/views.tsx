import type { SessionView } from "../../src/views/registry";

import { filesIcon, globeIcon, smartphoneIcon } from "@jade/icons";
import { signal, Text, View } from "nsh";
import { Button, Input } from "nsh/base";

import { viewRegistry } from "../../src/views/registry";

/** A view that reads its session and keeps what the person types in it. */
export const files: SessionView = {
	identifier: "files",
	icon: filesIcon,
	title: () => "Files",
	content: (properties) => {
		const search = signal("");

		return (
			<View class="flex-1 gap-3 p-4">
				<Text class="text-foreground text-[13px]">{`Files of ${properties.session.title}`}</Text>
				<Text class="text-muted-foreground text-[13px]">{`${properties.session.transcript.length} messages`}</Text>
				<Input
					value={search()}
					onChange={({ value }) => search.set(value)}
					accessibilityLabel="Find a file"
					placeholder="Find a file"
					class="border-border bg-card text-foreground placeholder:text-tertiary corner-squircle h-8 rounded-md border px-2 text-[13px]"
				/>
			</View>
		);
	},
};

const browser: SessionView = {
	identifier: "browser",
	icon: globeIcon,
	title: () => "Browser",
	content: () => <Text class="text-foreground p-4 text-[13px]">A page</Text>,
};

let unregisterBrowser = () => {};

/** What the plugin of the browser does as it starts. */
export function runBrowser() {
	unregisterBrowser = viewRegistry.register(browser);
}

/** How long the view `notes` is away while it restarts. */
const RESTART_MILLISECONDS = 500;

/** Registers a view that goes away for a moment when the person restarts it, as with an update of its plugin. */
export function runNotes() {
	const unregister = viewRegistry.register({
		identifier: "notes",
		icon: filesIcon,
		title: () => "Notes",
		content: () => (
			<Button
				onPress={() => {
					unregister();
					setTimeout(runNotes, RESTART_MILLISECONDS);
				}}
			>
				<Text class="text-foreground p-4 text-[13px]">Restart the notes</Text>
			</Button>
		),
	});
}

/** A view with a long name, that stops and runs the browser. */
export const devices: SessionView = {
	identifier: "devices",
	icon: smartphoneIcon,
	title: () => "Simulators and connected devices",
	content: () => (
		<View class="flex-1 items-start gap-3 p-4">
			<Button onPress={() => unregisterBrowser()}>
				<Text class="text-foreground text-[13px]">Stop the browser</Text>
			</Button>
			<Button onPress={runBrowser}>
				<Text class="text-foreground text-[13px]">Run the browser</Text>
			</Button>
		</View>
	),
};
