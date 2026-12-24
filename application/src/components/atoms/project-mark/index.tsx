import { Icon } from "@jade/components/icon";
import { squareDashedIcon } from "@jade/icons";
import { Text, View } from "nsh";

import { formatInitial } from "../../../sessions/format";
import { projectMarkClasses } from "./classes";

// None is the mint of the default themes, which marks what is alive (D-0092).
const HUES = [340, 205, 255, 300, 25, 60];

type ProjectMarkProperties = {
	/** Its name. Without one, an outline without a letter stands for no project. */
	project: string | undefined;
};

/** The first letter of a project as a capital, in a colour that its name decides. */
export function ProjectMark(properties: ProjectMarkProperties) {
	const classes = () => projectMarkClasses();
	const hue = (project: string) => {
		let hash = 0;
		for (const character of project) hash = (hash * 31 + (character.codePointAt(0) ?? 0)) % 9973;

		return HUES[hash % HUES.length];
	};

	return (
		<If when={properties.project} else={<Icon glyph={squareDashedIcon} class={classes().none()} />}>
			{(project) => (
				<View
					testID="projectMark"
					class={classes().base()}
					style={{ backgroundColor: `oklch(0.45 0.09 ${hue(project())})` }}
				>
					<Text class={classes().letter()}>{formatInitial(project())}</Text>
				</View>
			)}
		</If>
	);
}
