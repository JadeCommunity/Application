import type { ModelLine } from "../../../sessions/model-lines";

import { Icon } from "@jade/components/icon";
import { checkIcon } from "@jade/icons";
import { Text, View } from "nsh";
import { t } from "nsh/i18n";

import { findAgent } from "../../../sessions/agents";
import { isReady } from "../../../sessions/starting";
import { AgentMark } from "../../atoms/agent-mark";
import { LevelBars } from "../../atoms/level-bars";
import { StarMark } from "../../atoms/star-mark";
import { agentPickerClasses } from "./classes";

/** The place of a bar, in points. It is more than twice as wide as the bar, and as high as the line, for the pointer. */
const BAR_PLACE = 12;

/** The room for the name of a level beside its bars, in points. */
const WORD_WIDTH = 66;

type ModelRowProperties = {
	line: ModelLine;

	/** It stands among the models of several agents, so it says whose it is. */
	hasMark: boolean;

	/** The arrows or the pointer are on it. */
	isMarked: boolean;

	/** The session runs with it. */
	isTaken: boolean;
	isFavorite: boolean;

	/** The level that a press takes, from 0, and whether the person went there. */
	level?: number;
	isPointed: boolean;

	/** The person picked it, and the agent takes its time. */
	isChanging: boolean;

	onMark: () => void;

	/** The pointer came over the bar of a level, or left them. */
	onPoint: (level: number | undefined) => void;

	onTake: (level: number | undefined) => void;
	onFavorite: () => void;

	/** Tells where it is in its group, in points. */
	onPlace: (place: { top: number; height: number }) => void;
};

/**
 * The line of a model. With the pointer or the arrows on it, it shows its levels as bars and the star. A press takes the
 * model with the level that it shows, and one on a bar with that level.
 */
export function ModelRow(properties: ModelRowProperties) {
	const levels = () => properties.line.model.efforts ?? [];
	const canStart = () => isReady(properties.line.agent);
	const word = () => levels()[properties.level ?? -1]?.name;

	const classes = () =>
		agentPickerClasses({
			isPointed: properties.isPointed,
			isMarked: properties.isMarked && canStart(),
			isTaken: properties.isTaken,
			isFavorite: properties.isFavorite,
		});

	return (
		<View
			testID={`model-${properties.line.key}`}
			role="option"
			accessible
			accessibilityLabel={[properties.line.model.name, word()].filter(Boolean).join(", ")}
			accessibilityState={{ selected: properties.isTaken }}
			focusable={false}
			disabled={!canStart()}
			class={classes().line()}
			onLayout={({ bounds }) => properties.onPlace({ top: bounds.origin.y, height: bounds.size.height })}
			// Not as the pointer comes over it, because a list that scrolls brings lines under a pointer that rests.
			onMouseMove={properties.onMark}
			onPress={() => properties.onTake(properties.level)}
		>
			<If when={properties.hasMark}>
				<AgentMark agent={findAgent(properties.line.agent.identifier)} />
			</If>
			<View class={classes().lineTexts()}>
				<Text class={classes().lineName()}>{properties.line.model.name}</Text>
				<Icon glyph={checkIcon} size={14} class={classes().lineCheck()} />
			</View>
			<If when={properties.isChanging}>
				<Text class={classes().lineChanging()}>{t("agentPicker.changing")}</Text>
			</If>
			<If when={levels().length > 0 && canStart() && !properties.isChanging}>
				<View class={classes().lineLevel()}>
					<Text class={classes().lineWord()} style={{ width: WORD_WIDTH }}>
						{word()}
					</Text>
					<LevelBars
						count={levels().length}
						level={properties.level}
						isTaken={properties.isTaken && !properties.isPointed}
						slotWidth={BAR_PLACE}
						pointed={properties.isPointed ? properties.level : undefined}
						onPoint={properties.onPoint}
						onPress={properties.onTake}
					/>
				</View>
			</If>
			<View testID="star" focusable={false} class={classes().star()} onPress={properties.onFavorite}>
				<StarMark isFilled={properties.isFavorite} />
			</View>
		</View>
	);
}
