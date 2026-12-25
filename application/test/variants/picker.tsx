import type { Way } from "../../src/components/family/context";
import type { Workbench } from "./workbench";

import { keymap, signal, Text, View } from "nsh";
import { Button } from "nsh/base";
import { Application, currentWindow } from "nsh/desktop";

import { STATES } from "./stages";

/** The names of the ways, which the owner reads. */
const WAYS: readonly { way: Way; title: string }[] = [
	{ way: "list", title: "Na lista" },
	{ way: "composer", title: "No campo" },
	{ way: "panel", title: "No painel" },
];

/** The height of the strip, which the window has beside that of the application. */
export const PICKER_HEIGHT = 36;

const CHOSEN = "#ffffff24";
const HOVERED = "#ffffff12";
const NOTHING = "#ffffff00";

type GroupProperties = {
	heading: string;
	titles: readonly string[];

	/** The place of the title that shows now. */
	chosen: number;

	onChoose: (place: number) => void;
};

/**
 * One group of the picker. Its colors are fixed and none is a token of the theme, so that it never reads as a part of
 * what the owner judges.
 */
function Group(properties: GroupProperties) {
	return (
		<View
			role="group"
			accessibilityLabel={properties.heading}
			style={{ flexDirection: "row", alignItems: "center", gap: 1 }}
		>
			<Text style={{ color: "#ffffff8a", fontSize: 11, paddingHorizontal: 6 }}>{properties.heading}</Text>
			<Each of={properties.titles} key={(title) => title}>
				{(title, index) => (
					<Button
						focusable={false}
						testID={`pick/${title()}`}
						accessibilityState={{ pressed: index() === properties.chosen }}
						style={{
							height: 24,
							justifyContent: "center",
							paddingHorizontal: 7,
							borderRadius: 6,
							backgroundColor: index() === properties.chosen ? CHOSEN : NOTHING,
						}}
						hoverStyle={{ backgroundColor: index() === properties.chosen ? CHOSEN : HOVERED }}
						onPress={() => properties.onChoose(index())}
					>
						<Text
							style={{
								color: index() === properties.chosen ? "#ffffff" : "#ffffffa6",
								fontSize: 12,
								fontWeight: index() === properties.chosen ? "500" : "400",
							}}
						>
							{title()}
						</Text>
					</Button>
				)}
			</Each>
		</View>
	);
}

type PickerProperties = {
	workbench: Workbench;
};

/**
 * Flips the way and the state, by pointer or from anywhere by keyboard. It is a strip under the application and covers
 * nothing of it, because the ways use the list, the composer and the panel at the right.
 */
export function Picker(properties: PickerProperties) {
	const { workbench } = properties;
	const isHidden = signal(false);
	const wayPlace = () => WAYS.findIndex(({ way }) => way === workbench.way());
	const statePlace = () => STATES.findIndex(({ name }) => name === workbench.stage()?.state);

	const step = (from: number, by: number, count: number) => (from + by + count) % count;
	const flip = (by: number) => workbench.way.set(WAYS[step(wayPlace(), by, WAYS.length)].way);
	const show = (by: number) => workbench.show(STATES[step(statePlace(), by, STATES.length)].name);

	keymap.bind(
		{
			"mod+alt+right": () => flip(1),
			"mod+alt+left": () => flip(-1),
			"mod+alt+down": () => show(1),
			"mod+alt+up": () => show(-1),
			// Option+Command+H belongs to macOS, which hides the other applications with it, and NSH refuses it.
			"mod+alt+p": () => isHidden.set(!isHidden()),
		},
		{ when: "always", scope: "app" },
	);

	// Nothing goes on without the window here.
	currentWindow().on("closePress", () => Application.quit());

	return (
		<If when={!isHidden()}>
			<View
				testID="picker"
				style={{
					height: PICKER_HEIGHT,
					flexDirection: "row",
					alignItems: "center",
					justifyContent: "center",
					gap: 10,
					backgroundColor: "#141414",
				}}
			>
				<Group
					heading="Lugar"
					titles={WAYS.map(({ title }) => title)}
					chosen={wayPlace()}
					onChoose={(chosen) => workbench.way.set(WAYS[chosen].way)}
				/>
				<Group
					heading="Momento"
					titles={STATES.map(({ title }) => title)}
					chosen={statePlace()}
					onChoose={(chosen) => workbench.show(STATES[chosen].name)}
				/>
			</View>
		</If>
	);
}
