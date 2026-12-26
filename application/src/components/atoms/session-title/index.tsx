import { SingleLine } from "@jade/components/single-line";
import { platform, Text } from "nsh";

import { sessionTitleClasses } from "./classes";

type SessionTitleProperties = {
	title: string;

	/** Its look and its place in the row, as classes. */
	class?: string;

	/** Tells whether the title is cut, for the tooltip of the desktop. */
	onCutChange: (isCut: boolean) => void;
};

/**
 * The title of a session in a list. A phone has no tooltip that shows all of a long one, so it has a second line there: two
 * titles that begin alike tell themselves apart.
 */
export function SessionTitle(properties: SessionTitleProperties) {
	if (platform.desktop)
		return <SingleLine text={properties.title} class={properties.class} onCutChange={properties.onCutChange} />;

	return <Text class={sessionTitleClasses().base({ class: properties.class })}>{properties.title}</Text>;
}
