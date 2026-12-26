import type { ProjectLook } from "../../../sessions/project-look";

import { Icon } from "@jade/components/icon";
import { SingleLine } from "@jade/components/single-line";
import { Tooltip } from "@jade/components/tooltip";
import { checkIcon } from "@jade/icons";
import { inputModality, signal, View, windowSize } from "nsh";

import { ProjectMark } from "../../atoms/project-mark";
import { projectOptionClasses } from "./classes";

/** From the content of a row to the outer edge of the list, in points: the padding of both, and the border. */
const AROUND_ROW = 8 + 4 + 1;

/** From the list, or from the row, to the tooltip. */
const GAP = 4;

/** The widest that the tooltip gets, as in its classes. */
const TOOLTIP_WIDTH = 360;

type ProjectOptionProperties = {
	/** The project, or nothing for no project at all. */
	project?: ProjectLook;

	title: string;

	/** Where the project is, or what its absence means. */
	detail: string;

	/** Whether the pointer or the keys marked the row. */
	marked: boolean;

	/** Where the list ends, in points from the left of the window. */
	listEnd: number;
};

/**
 * What the row of a project holds in the list under the composer. Two projects can have the same name and folders that end
 * alike, so a tooltip shows both texts in full when one is cut, for the pointer and for the keys.
 */
export function ProjectOption(properties: ProjectOptionProperties) {
	const classes = () => projectOptionClasses();
	const cutTitle = signal(false);
	const cutDetail = signal(false);
	const rests = signal(false);
	const hasRoomBeside = () => windowSize().width - properties.listEnd >= GAP + TOOLTIP_WIDTH;

	return (
		<View
			class={classes().base()}
			tooltip={
				<Tooltip
					// Beside the list it covers no other project. macOS would let it hang out of a window without that room.
					placement={hasRoomBeside() ? "right" : "bottom"}
					align={hasRoomBeside() ? "center" : "start"}
					offset={hasRoomBeside() ? AROUND_ROW + GAP : GAP}
					label={`${properties.title}\n${properties.detail}`}
					disabled={!cutTitle() && !cutDetail()}
					open={rests() || (properties.marked && inputModality() === "keyboard")}
					onOpenChange={(open) => rests.set(open)}
					class={classes().whole()}
				/>
			}
		>
			<ProjectMark project={properties.project} />
			<View class={classes().texts()}>
				<SingleLine text={properties.title} class={classes().title()} onCutChange={(isCut) => cutTitle.set(isCut)} />
				<SingleLine
					// The end of a path tells it from the others.
					cutsStart={properties.project !== undefined}
					text={properties.detail}
					class={classes().detail()}
					onCutChange={(isCut) => cutDetail.set(isCut)}
				/>
			</View>
			<Icon glyph={checkIcon} size={14} class={classes().check()} />
		</View>
	);
}
