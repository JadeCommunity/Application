import { Icon } from "@jade/components/icon";
import { messageSquareIcon } from "@jade/icons";
import { Text, View } from "nsh";

import { formatCount } from "../../../sessions/format";
import { commentCountClasses } from "./classes";

type CommentCountProperties = { count: number };

/** How many comments something has, as a mark. There is none without one. */
export function CommentCount(properties: CommentCountProperties) {
	const classes = () => commentCountClasses();

	return (
		<If when={properties.count > 0}>
			<View testID="commentCount" class={classes().base()}>
				<Icon glyph={messageSquareIcon} size={12} class={classes().icon()} />
				<Text class={classes().count()}>{formatCount(properties.count)}</Text>
			</View>
		</If>
	);
}
