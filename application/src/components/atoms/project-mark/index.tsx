import type { ProjectLook } from "../../../sessions/project-look";

import { Icon } from "@jade/components/icon";
import { squareDashedIcon } from "@jade/icons";
import { findGlyph } from "@jade/icons/names";
import { colorScheme, Text, View } from "nsh";

import { formatInitial } from "../../../sessions/format";
import { chosenColor, hueOf } from "../../../sessions/project-look";
import { projectMarkClasses } from "./classes";

type ProjectMarkProperties = {
	/** Its project. Without one, an outline without a letter stands for no project. */
	project: ProjectLook | undefined;
};

/**
 * The mark of a project, in the color that a person chose or in one that its folder decides: the icon that they chose, or
 * the first letter of its name on a tile. An icon has all of the 16 points, because in a tile its lines run together. One
 * that Lucide does not have any more gives way to the letter.
 */
export function ProjectMark(properties: ProjectMarkProperties) {
	return (
		<If when={properties.project} else={<Icon glyph={squareDashedIcon} class={projectMarkClasses().none()} />}>
			{(project) => {
				const color = () => chosenColor(project());
				const classes = () => projectMarkClasses({ color: color() ?? "automatic" });

				/** The color without a choice. An icon has no tile around it, so it is lighter on a dark theme. */
				const automatic = (lightness: number) => (color() ? undefined : `oklch(${lightness} 0.09 ${hueOf(project())})`);

				return (
					<If
						when={findGlyph(project().icon ?? "")}
						else={
							<View testID="projectMark" class={classes().tile()} style={{ backgroundColor: automatic(0.45) }}>
								<Text allowFontScaling={false} class={classes().letter()}>
									{formatInitial(project().name)}
								</Text>
							</View>
						}
					>
						{(glyph) => (
							<Icon
								glyph={glyph()}
								color={automatic(colorScheme() === "dark" ? 0.72 : 0.45)}
								class={classes().icon()}
							/>
						)}
					</If>
				);
			}}
		</If>
	);
}
