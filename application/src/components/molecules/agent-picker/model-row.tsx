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

	/** The list has models of several agents, so each line says whose it is. */
	hasMark: boolean;

	/** Its level is the one that the session runs with. */
	hasTakenLevel: boolean;
	isFavorite: boolean;

	/** The level that a press takes, from 0, and whether the person went there. */
	level?: number;
	isPointed: boolean;

	/** The person picked it, and the agent takes its time. */
	isChanging: boolean;

	/** The pointer came over the bar of a level, or left them. */
	onPoint: (level: number | undefined) => void;

	/** The pointer came over the star, or left it. */
	onStar: (isOver: boolean) => void;
};

/** What the line of a model holds: its name, and with the pointer or the keys on it its levels and the star. */
export function ModelRow(properties: ModelRowProperties) {
	const classes = () => agentPickerClasses({ isPointed: properties.isPointed });
	const levels = () => properties.line.model.efforts ?? [];

	return (
		<View class={classes().lineBody()}>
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
			<If when={levels().length > 0 && isReady(properties.line.agent) && !properties.isChanging}>
				<View class={classes().lineLevel()}>
					<Text class={classes().lineWord()} style={{ width: WORD_WIDTH }}>
						{levels()[properties.level ?? -1]?.name}
					</Text>
					<LevelBars
						count={levels().length}
						level={properties.level}
						isTaken={properties.hasTakenLevel}
						slotWidth={BAR_PLACE}
						pointed={properties.isPointed ? properties.level : undefined}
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
