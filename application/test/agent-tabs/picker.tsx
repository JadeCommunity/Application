import type { Signal } from "nsh";

import { keymap, platform, signal, Text, View } from "nsh";
import { Button } from "nsh/base";

import { tabsVariant } from "../../src/components/molecules/agent-picker/tabs-variant";
import { cases, variants } from "./cases";

const CHOSEN = "#ffffff24";
const NOTHING = "#ffffff00";

type GroupProperties = { heading: string; names: readonly string[]; chosen: number; onChoose: (index: number) => void };

/** Its colors are fixed and none is a token of the theme, so that it never reads as a part of what the owner judges. */
function Group(properties: GroupProperties) {
	return (
		<View role="group" accessibilityLabel={properties.heading} style={{ width: 168, gap: 1 }}>
			<Text style={{ color: "#ffffff8a", fontSize: 11, lineHeight: 16, paddingHorizontal: 8, paddingBottom: 3 }}>
				{properties.heading}
			</Text>
			<Each of={properties.names} key={(name) => name}>
				{(name, index) => (
					<Button
						focusable={false}
						testID={`pick/${name()}`}
						accessibilityState={{ pressed: index() === properties.chosen }}
						style={{
							height: platform.desktop ? 22 : 40,
							justifyContent: "center",
							paddingHorizontal: 8,
							borderRadius: 6,
							backgroundColor: index() === properties.chosen ? CHOSEN : NOTHING,
						}}
						onPress={() => properties.onChoose(index())}
					>
						<Text style={{ color: index() === properties.chosen ? "#ffffff" : "#ffffffa6", fontSize: 12 }}>
							{name()}
						</Text>
					</Button>
				)}
			</Each>
		</View>
	);
}

type PickerProperties = { shown: number; onShow: (index: number) => void; isHidden: Signal<boolean> };

/** Flips the variant and the case: by pointer, by keys with Option+Command, and by a press on a phone. */
export function Picker(properties: PickerProperties) {
	const { isHidden } = properties;
	const isOpen = signal(platform.desktop);
	const chosen = () => variants.findIndex(({ value }) => value === tabsVariant());
	const pick = (index: number) => tabsVariant.set(variants[(index + variants.length) % variants.length].value);
	const show = (index: number) => properties.onShow((index + cases.length) % cases.length);

	keymap.bind(
		{
			"mod+alt+0": () => pick(0),
			"mod+alt+1": () => pick(1),
			"mod+alt+2": () => pick(2),
			"mod+alt+3": () => pick(3),
			"mod+alt+right": () => pick(chosen() + 1),
			"mod+alt+left": () => pick(chosen() - 1),
			"mod+alt+down": () => show(properties.shown + 1),
			"mod+alt+up": () => show(properties.shown - 1),
			"mod+alt+p": () => isHidden.set(!isHidden()),
		},
		{ when: "always", scope: "app" },
	);

	const surface = {
		padding: 6,
		paddingTop: 8,
		borderRadius: 12,
		borderWidth: 1,
		borderColor: "#ffffff1a",
		backgroundColor: "#141414",
	};

	return (
		<If when={!isHidden()}>
			<View style={{ position: "absolute", top: platform.desktop ? 64 : 116, left: platform.desktop ? 276 : 16 }}>
				<If
					when={isOpen()}
					else={
						<Button
							testID="pick/open"
							style={{ ...surface, paddingHorizontal: 14, height: 44, justifyContent: "center" }}
							onPress={() => isOpen.set(true)}
						>
							<Text style={{ color: "#ffffff", fontSize: 13 }}>
								{`${variants[chosen()].name} · ${cases[properties.shown].name}`}
							</Text>
						</Button>
					}
				>
					<View testID="picker" style={{ ...surface, flexDirection: "row", gap: 6 }}>
						<Group
							heading="Onde fica o nome do agente"
							names={variants.map(({ name }) => name)}
							chosen={chosen()}
							onChoose={(index) => {
								pick(index);
								isOpen.set(platform.desktop);
							}}
						/>
						<Group
							heading="Caso"
							names={cases.map(({ name }) => name)}
							chosen={properties.shown}
							onChoose={(index) => {
								show(index);
								isOpen.set(platform.desktop);
							}}
						/>
					</View>
				</If>
			</View>
		</If>
	);
}
