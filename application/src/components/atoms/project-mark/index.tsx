import { Text, View } from "nsh";

import { classes } from "./classes";

const HUES = [165, 205, 255, 300, 25, 60];

type ProjectMarkProperties = {
	project: string;
};

const styles = classes();

/** The first letter of a project, in a colour that its name decides. */
export function ProjectMark(properties: ProjectMarkProperties) {
	const hue = () => {
		let hash = 0;
		for (const character of properties.project) hash = (hash * 31 + (character.codePointAt(0) ?? 0)) % 9973;

		return HUES[hash % HUES.length];
	};

	return (
		<View class={styles.mark()} style={{ backgroundColor: `oklch(0.45 0.09 ${hue()})` }}>
			<Text class={styles.letter()}>{properties.project.slice(0, 1)}</Text>
		</View>
	);
}
