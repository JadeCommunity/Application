import type { Signal } from "nsh";

import { keymap, platform, signal, Text, View } from "nsh";
import { Button } from "nsh/base";

import { emptyVariant } from "../../src/components/molecules/empty-state/variant";
import { places } from "./places";

/** The variants of T-0238, with the state of today for comparison. */
export const VARIANTS = [
	{ value: "today", name: "Hoje" },
	{ value: "firstRow", name: "Primeira linha" },
	{ value: "rail", name: "Trilho" },
	{ value: "centre", name: "Centro" },
] as const;

const CHOSEN = "#ffffff24";
const NOTHING = "#ffffff00";

type GroupProperties = { heading: string; names: readonly string[]; chosen: number; onChoose: (index: number) => void };

/** Its colors are fixed and none is a token of the theme, so that it never reads as a part of what the owner judges. */
function Group(properties: GroupProperties) {
	return (
		<View role="group" accessibilityLabel={properties.heading} style={{ width: 132, gap: 1 }}>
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

type PickerProperties = { place: number; onPlace: (index: number) => void; isHidden: Signal<boolean> };

/** Flips the variant and the place: by pointer, by the keys 1 to 3 and 0 with Option+Command, and by a press on a phone. */
export function Picker(properties: PickerProperties) {
	const { isHidden } = properties;
	const place = () => properties.place;
	const isOpen = signal(platform.desktop);
	const chosen = () => VARIANTS.findIndex(({ value }) => value === emptyVariant());
	const pick = (index: number) => emptyVariant.set(VARIANTS[(index + VARIANTS.length) % VARIANTS.length].value);
	const show = (index: number) => properties.onPlace((index + places.length) % places.length);

	keymap.bind(
		{
			"mod+alt+0": () => pick(0),
			"mod+alt+1": () => pick(1),
			"mod+alt+2": () => pick(2),
			"mod+alt+3": () => pick(3),
			"mod+alt+right": () => pick(chosen() + 1),
			"mod+alt+left": () => pick(chosen() - 1),
			"mod+alt+down": () => show(place() + 1),
			"mod+alt+up": () => show(place() - 1),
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
			<View style={{ position: "absolute", bottom: platform.desktop ? 40 : 108, left: platform.desktop ? 8 : 16 }}>
				<If
					when={isOpen()}
					else={
						<Button
							testID="pick/open"
							style={{ ...surface, paddingHorizontal: 14, height: 44, justifyContent: "center" }}
							onPress={() => isOpen.set(true)}
						>
							<Text
								style={{ color: "#ffffff", fontSize: 13 }}
							>{`${VARIANTS[chosen()].name} · ${places[place()].name}`}</Text>
						</Button>
					}
				>
					<View testID="picker" style={{ ...surface, flexDirection: platform.desktop ? "row" : "column", gap: 6 }}>
						<Group
							heading="Onde ficam as palavras"
							names={VARIANTS.map(({ name }) => name)}
							chosen={chosen()}
							onChoose={(index) => {
								pick(index);
								isOpen.set(platform.desktop);
							}}
						/>
						<If when={!platform.desktop}>
							<Group
								heading="Tela limpa"
								names={["Ocultar por 6 s"]}
								chosen={-1}
								onChoose={() => {
									isOpen.set(false);
									isHidden.set(true);
									setTimeout(() => isHidden.set(false), 6000);
								}}
							/>
						</If>
						<Group
							heading="Lugar"
							names={places.map(({ name }) => name)}
							chosen={place()}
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
