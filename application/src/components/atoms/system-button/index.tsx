import type { Glyph } from "@jade/icons";
import type { MenuButtonItem } from "nsh/base";

import { Icon } from "@jade/components/icon";
import { computed, fontScale, nativeComponent, platform, Text, token, View } from "nsh";
import { Button, MenuButton } from "nsh/base";

import { looksSame } from "../../same-look";
import { systemButtonClasses } from "./classes";

/** How much a button stands out: the one that a person looks for, one beside it, one that warns, or one that floats. */
export type ButtonTone = "prominent" | "strong" | "quiet" | "attention" | "glass";

type Look = {
	label: string;
	identifier: string;
	symbol?: string;
	title?: string;
	detail?: string;
	foreground: string;
	quiet: string;
	background?: string;
	isGlass: boolean;
	isBrief: boolean;
	state: "ready" | "busy" | "disabled";

	/** The text size of the person, for which the button measures itself again. */
	scale: number;
};

/** The button of UIKit, from `jade-phone`. */
const NativeButton = nativeComponent<
	{ look: Look; menu?: MenuButtonItem[] },
	{ press: null; select: { id: string }; measure: { width: number } }
>("jade.button", { props: ["look", "menu"], events: ["press", "select", "measure"] });

type SystemButtonProperties = {
	/** What screen readers say. */
	label: string;

	/** The name that tests find the button by. */
	testID: string;

	tone: ButtonTone;

	/** The symbol of Apple, and the glyph that another system draws in its place. */
	symbol?: string;
	glyph?: Glyph;

	title?: string;

	/** A second text after the title, in a quieter tone. */
	detail?: string;

	/** Shows the symbol alone, in a circle. Screen readers say the same. */
	brief?: boolean;

	/** What it does is on its way. */
	busy?: boolean;
	disabled?: boolean;

	/** The menu that a press opens. Without one, the button tells of its press. */
	menu?: MenuButtonItem[];
	onSelect?: (item: string) => void;
	onPress?: () => void;

	/** Tells how wide it is with all that it shows, also while it is brief or has less room. Only the button of iOS does. */
	onWidth?: (points: number) => void;

	/** Where it sits in its parent, as classes of layout. */
	class?: string;
};

/** A color with that part of its strength, from 0 to 1. */
function fade(color: string, part: number): string {
	return (
		color.slice(0, 7) +
		Math.round(255 * part)
			.toString(16)
			.padStart(2, "0")
	);
}

/** The colors of a tone in the theme that shows. */
function colorsOf(tone: ButtonTone): Pick<Look, "foreground" | "background" | "quiet"> {
	switch (tone) {
		case "prominent":
			return {
				foreground: token("primary-foreground"),
				background: token("primary"),
				quiet: token("primary-foreground"),
			};
		case "strong":
			return { foreground: token("background"), background: token("foreground"), quiet: token("background") };
		case "attention":
			return {
				foreground: token("foreground"),
				background: fade(token("attention"), 0.2),
				quiet: token("muted-foreground"),
			};
		case "glass":
			return { foreground: token("foreground"), background: token("card"), quiet: token("muted-foreground") };
		case "quiet":
			return {
				foreground: token("foreground"),
				background: fade(token("foreground"), 0.08),
				quiet: token("muted-foreground"),
			};
	}
}

/**
 * A button of a phone, 36 points high with room for a finger around it. On iOS it is that of the system, with its symbol,
 * its press and its menu, and on Android it is drawn here and opens the menu of that system.
 */
export function SystemButton(properties: SystemButtonProperties) {
	const state = () => {
		if (properties.busy) return "busy";

		return properties.disabled ? "disabled" : "ready";
	};

	const look = computed<Look>(
		() => ({
			label: properties.label,
			identifier: properties.testID,
			symbol: properties.symbol,
			title: properties.title,
			detail: properties.detail,
			...colorsOf(properties.tone),
			isGlass: properties.tone === "glass",
			isBrief: properties.brief === true,
			state: state(),
			scale: fontScale(),
		}),
		{ equals: looksSame },
	);

	const menu = computed(() => properties.menu, { equals: looksSame });

	return (
		<If when={platform.os === "ios"} else={<DrawnButton {...properties} />}>
			{/* NSH does not know that a native button took a press, which would reach what is around it too. */}
			<View
				testID={properties.testID}
				accessible={false}
				focusable={false}
				class={systemButtonClasses({ isBrief: properties.brief }).place({ class: properties.class })}
				onPress={() => {}}
			>
				<NativeButton
					look={look()}
					menu={menu()}
					class={systemButtonClasses().native()}
					onPress={() => properties.onPress?.()}
					onSelect={({ id }) => properties.onSelect?.(id)}
					onMeasure={({ width }) => properties.onWidth?.(width)}
				/>
			</View>
		</If>
	);
}

function DrawnButton(properties: SystemButtonProperties) {
	const isOff = () => properties.disabled === true || properties.busy === true;
	const title = () => (properties.brief ? undefined : properties.title);
	const classes = () => systemButtonClasses({ tone: properties.tone, isOff: isOff(), isRound: !title() });

	const content = () => (
		<View class={classes().face()}>
			<If when={properties.glyph}>{(glyph) => <Icon glyph={glyph()} class={classes().content()} />}</If>
			<If when={title()}>{(title) => <Text class={classes().title()}>{title()}</Text>}</If>
			<If when={title() && properties.detail}>{(detail) => <Text class={classes().detail()}>{detail()}</Text>}</If>
		</View>
	);

	return (
		<If
			when={properties.menu}
			else={
				<Button
					testID={properties.testID}
					accessibilityLabel={properties.label}
					busy={properties.busy}
					disabled={isOff()}
					class={classes().room({ class: properties.class })}
					onPress={() => properties.onPress?.()}
				>
					{content()}
				</Button>
			}
		>
			{(menu) => (
				<MenuButton
					testID={properties.testID}
					accessibilityLabel={properties.label}
					disabled={isOff()}
					items={menu()}
					class={classes().room({ class: properties.class })}
					onSelect={({ id }) => properties.onSelect?.(id)}
				>
					{content()}
				</MenuButton>
			)}
		</If>
	);
}
