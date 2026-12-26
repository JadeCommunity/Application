import type { ConfigurationOptionChoice } from "jade-client";

import { nativeComponent, platform, token } from "nsh";

import { LevelSlider } from "../../molecules/level-slider";

type Look = { label: string; identifier: string; levels: string[]; level: number; tint: string };

/** The slider of UIKit with a tick for each level, from `jade-phone`. */
const NativeSlider = nativeComponent<{ look: Look }, { pass: { level: number }; pick: { level: number } }>(
	"jade.level-slider",
	{ props: ["look"], events: ["pass", "pick"] },
);

type SystemSliderProperties = {
	/** What it sets, for screen readers. */
	label: string;
	levels: readonly ConfigurationOptionChoice[];
	value?: string;
	onPick: (value: string) => void;

	/** The level that the finger is at while it holds the thumb. */
	onPass?: (value: string | undefined) => void;
};

/**
 * A few levels with names on the slider of the system. It tells VoiceOver the name of the level, and rests only on one of
 * them. Another system has the slider of the desktop.
 */
export function SystemSlider(properties: SystemSliderProperties) {
	const taken = () =>
		Math.max(
			0,
			properties.levels.findIndex(({ value }) => value === properties.value),
		);

	return (
		<If when={platform.os === "ios"} else={<LevelSlider {...properties} />}>
			<NativeSlider
				look={{
					label: properties.label,
					identifier: "levelSlider",
					levels: properties.levels.map(({ name }) => name),
					level: taken(),
					tint: token("primary"),
				}}
				class="h-11 self-stretch"
				onPass={({ level }) => properties.onPass?.(properties.levels[level]?.value)}
				onPick={({ level }) => {
					const picked = properties.levels[level]?.value;
					properties.onPass?.(undefined);

					if (picked !== undefined && picked !== properties.value) properties.onPick(picked);
				}}
			/>
		</If>
	);
}
