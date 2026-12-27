import type { ModelLine } from "../../../sessions/model-lines";

import { Icon } from "@jade/components/icon";
import { checkIcon } from "@jade/icons";
import { PanResponder, signal, Text, View } from "nsh";
import { t } from "nsh/i18n";
import { Haptics } from "nsh/mobile";

import { findAgent } from "../../../sessions/agents";
import { AgentMark } from "../../atoms/agent-mark";
import { LevelBars } from "../../atoms/level-bars";
import { StarMark } from "../../atoms/star-mark";
import { agentSheetClasses } from "./classes";

/** How far a finger goes sideways before the line follows it, and from one level to the next, in points. */
const REACH = 10;
const STEP = 24;

const BAR_PLACE = 7;

type ModelLineProperties = {
	line: ModelLine;
	hasMark: boolean;
	isTaken: boolean;
	isFavorite: boolean;

	/** The level that a tap takes with the model, from 0. */
	level?: number;

	/** The person picked it, and the agent takes its time. */
	isChanging: boolean;

	onTake: (level: number | undefined) => void;
	onFavorite: () => void;
};

/**
 * A model in the sheet of a phone, with the level that a tap takes with it. A finger that goes sideways over the line changes
 * that level, and takes both as it lets go. A long press makes the model a favorite.
 */
export function ModelLineRow(properties: ModelLineProperties) {
	const slid = signal<number>();
	const levels = () => properties.line.model.efforts ?? [];
	const level = () => slid() ?? properties.level;
	const word = () => levels()[level() ?? -1]?.name;
	const classes = () => agentSheetClasses({ isSliding: slid() !== undefined });

	const slide = (distance: number) => {
		const next = Math.max(0, Math.min(levels().length - 1, (properties.level ?? 0) + Math.round(distance / STEP)));

		if (next !== slid()) Haptics.selection();

		slid.set(next);
	};

	const drag = PanResponder.create({
		// A list that scrolls keeps every finger that goes up or down.
		onMoveShouldSetPanResponder: (_, { dx, dy }) =>
			levels().length > 1 && Math.abs(dx) > REACH && Math.abs(dx) > 2 * Math.abs(dy),
		onPanResponderMove: (_, { dx }) => slide(dx),
		onPanResponderRelease: () => {
			const taken = slid();
			slid.set(undefined);

			if (taken !== undefined) properties.onTake(taken);
		},
		onPanResponderTerminate: () => slid.set(undefined),
	});

	return (
		<View
			{...drag.panHandlers}
			role="radio"
			testID={`model-${properties.line.key}`}
			accessible
			accessibilityState={{ checked: properties.isTaken }}
			accessibilityLabel={[properties.line.model.name, word()].filter(Boolean).join(", ")}
			accessibilityActions={[
				{ name: "increment" },
				{ name: "decrement" },
				{
					name: "favorite",
					label: t(properties.isFavorite ? "agentPicker.removeFavorite" : "agentPicker.addFavorite"),
				},
			]}
			onAccessibilityAction={({ actionName }) => {
				if (actionName === "favorite") return properties.onFavorite();

				const next = (properties.level ?? 0) + (actionName === "increment" ? 1 : -1);

				if (levels()[next]) properties.onTake(next);
			}}
			onLongPress={() => {
				// A finger that rests on a level while it slides asks for no star.
				if (slid() !== undefined) return;

				Haptics.impact("light");
				properties.onFavorite();
			}}
			class={classes().line()}
			onPress={() => properties.onTake(properties.level)}
		>
			<If when={properties.hasMark}>
				<AgentMark agent={findAgent(properties.line.agent.identifier)} />
			</If>
			<Text class={classes().lineName()}>{properties.line.model.name}</Text>
			<If when={properties.isFavorite}>
				<StarMark isFilled />
			</If>
			<If when={properties.isChanging}>
				<Text class={classes().word()}>{t("agentPicker.changing")}</Text>
			</If>
			<If when={levels().length > 0 && !properties.isChanging}>
				<Text class={classes().word()}>{word()}</Text>
				<LevelBars
					count={levels().length}
					level={level()}
					isTaken={properties.isTaken && slid() === undefined}
					slotWidth={BAR_PLACE}
				/>
			</If>
			<Icon glyph={checkIcon} size={20} class={classes().check()} />
		</View>
	);
}
