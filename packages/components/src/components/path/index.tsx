import type { JSX } from "nsh";

import { signal, Text, View } from "nsh";

import { SingleLine } from "../single-line";
import { Tooltip } from "../tooltip";
import { pathClasses } from "./classes";

type PathProperties = {
	/** What stands before the path, such as a mark. */
	start?: JSX.Element;

	/** What the place belongs to. It is a text and leads nowhere. */
	parent: string;

	title: string;

	/** Where the path sits in its parent, as classes of layout. It has to give the path a width, for its parts to share. */
	class?: string;
};

/**
 * Where the person is, in one line: what the place belongs to, then its title. A tooltip shows both in full when one is
 * cut.
 */
export function Path(properties: PathProperties) {
	const cutParent = signal(false);
	const cutTitle = signal(false);
	const classes = () => pathClasses();

	return (
		<View
			class={classes().base({ class: properties.class })}
			tooltip={
				<Tooltip
					label={`${properties.parent} / ${properties.title}`}
					disabled={!cutParent() && !cutTitle()}
					class={classes().whole()}
				/>
			}
		>
			{properties.start}
			<SingleLine text={properties.parent} class={classes().parent()} onCutChange={(isCut) => cutParent.set(isCut)} />
			<Text class={classes().separator()}>/</Text>
			<SingleLine text={properties.title} class={classes().title()} onCutChange={(isCut) => cutTitle.set(isCut)} />
		</View>
	);
}
