import { Icon } from "@jade/components/icon";
import { starIcon } from "@jade/icons";
import { Image } from "nsh";

import star from "../../../../assets/marks/star.svg";
import { starMarkClasses } from "./classes";

type StarMarkProperties = { isFilled: boolean };

/** The star of a favorite, which is filled, or the outline that offers to make one. */
export function StarMark(properties: StarMarkProperties) {
	const classes = () => starMarkClasses();

	return (
		<If when={properties.isFilled} else={<Icon glyph={starIcon} size={14} class={classes().outline()} />}>
			<Image src={star} class={classes().filled()} />
		</If>
	);
}
