import type { JSX } from "nsh";

import { Text, View } from "nsh";

import { pathClasses } from "./classes";

type PathProperties = {
	/** What stands before the path, such as a mark. */
	start?: JSX.Element;

	/** What the place belongs to. It is a text and leads nowhere. */
	parent: string;

	title: string;

	/** Where the path sits in its parent, as classes of layout. */
	class?: string;
};

/** Where the person is, in one line: what the place belongs to, then its title. */
export function Path(properties: PathProperties) {
	const classes = () => pathClasses();

	return (
		<View class={classes().base({ class: properties.class })}>
			{properties.start}
			<Text class={classes().parent()}>{properties.parent}</Text>
			<Text class={classes().separator()}>/</Text>
			<Text class={classes().title()}>{properties.title}</Text>
		</View>
	);
}
