import { Text, View } from "nsh";

import { projectMarkClasses } from "./classes";

const HUES = [165, 205, 255, 300, 25, 60];

type ProjectMarkProperties = {
	project: string;
};

/** The first letter of a project, in a colour that its name decides. */
export function ProjectMark(properties: ProjectMarkProperties) {
	const classes = () => projectMarkClasses();
	const hue = () => {
		let hash = 0;
		for (const character of properties.project) hash = (hash * 31 + (character.codePointAt(0) ?? 0)) % 9973;

		return HUES[hash % HUES.length];
	};

	return (
		<View class={classes().base()} style={{ backgroundColor: `oklch(0.45 0.09 ${hue()})` }}>
			<Text class={classes().letter()}>{properties.project.slice(0, 1)}</Text>
		</View>
	);
}
