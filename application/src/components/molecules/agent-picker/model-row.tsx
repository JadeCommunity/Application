import type { ModelLine } from "../../../sessions/model-lines";

import { Icon } from "@jade/components/icon";
import { checkIcon } from "@jade/icons";
import { Text, View } from "nsh";

import { findAgent } from "../../../sessions/agents";
import { isReady } from "../../../sessions/starting";
import { AgentMark } from "../../atoms/agent-mark";
import { LevelBars } from "../../atoms/level-bars";
import { StarMark } from "../../atoms/star-mark";
import { agentPickerClasses } from "./classes";

/** The place of a bar, in points: as wide as the row is high up to five levels, and never less than macOS asks for. */
const SLOTS = { least: 20, most: 28, together: 140 };

/** The gap between two bars, in points. They stand close, so that they read as one stair with a step for each level. */
const BAR_GAP = 2;

/** The room for the name of a level beside its bars, in points. */
const WORD_WIDTH = 66;

type ModelRowProperties = {
	line: ModelLine;

	/** The list has models of several agents, so each line says whose it is. */
	hasMark: boolean;

	/** Its level is the one that the session runs with. */
	hasTakenLevel: boolean;
	isFavorite: boolean;

	/** The level that a press takes, from 0, and whether the person went there. */
	level?: number;
	isPointed: boolean;

	/** The pointer came over the bar of a level, or left them. */
	onPoint: (level: number | undefined) => void;

	/** The pointer came over the star, or left it. */
	onStar: (isOver: boolean) => void;
};

/** What the line of a model holds: its name, and with the pointer or the keys on it its levels and the star. */
export function ModelRow(properties: ModelRowProperties) {
	const classes = () => agentPickerClasses({ isPointed: properties.isPointed });
	const levels = () => properties.line.model.efforts ?? [];

	const slot = () => Math.max(SLOTS.least, Math.min(SLOTS.most, Math.floor(SLOTS.together / levels().length)));

	return (
		<View class={classes().lineBody()}>
			<If when={properties.hasMark}>
				<AgentMark agent={findAgent(properties.line.agent.identifier)} />
			</If>
			<View class={classes().lineTexts()}>
				<Text class={classes().lineName()}>{properties.line.model.name}</Text>
				<Icon glyph={checkIcon} size={14} class={classes().lineCheck()} />
			</View>
			<If when={levels().length > 0 && isReady(properties.line.agent)}>
				<View class={classes().lineLevel()}>
					<Text class={classes().lineWord()} style={{ width: WORD_WIDTH }}>
						{levels()[properties.level ?? -1]?.name}
					</Text>
					<LevelBars
						count={levels().length}
						level={properties.level}
						isTaken={properties.hasTakenLevel}
						slotWidth={slot()}
						barWidth={slot() - BAR_GAP}
						onPoint={properties.onPoint}
					/>
				</View>
			</If>
			<View
				testID="star"
				class={classes().star({ class: properties.isFavorite ? "" : "opacity-0 group-focus:opacity-100" })}
				onMouseEnter={() => properties.onStar(true)}
				onMouseLeave={() => properties.onStar(false)}
			>
				<StarMark isFilled={properties.isFavorite} />
			</View>
		</View>
	);
}
