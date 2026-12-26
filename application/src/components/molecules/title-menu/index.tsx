import type { Session } from "../../../sessions/session";

import { Icon } from "@jade/components/icon";
import { chevronDownIcon } from "@jade/icons";
import { Text } from "nsh";
import { MenuButton } from "nsh/base";
import { t } from "nsh/i18n";

import { titleMenuClasses } from "./classes";
import { placeItems } from "./items";

type TitleMenuProperties = {
	session: Session;

	/** The sessions that it comes from, from the first one on. A press on one opens it. */
	origins: readonly Session[];
	onOpen: (session: string) => void;

	/** The widest that it can be, in points. */
	room: number;
};

/**
 * The title of a session in the header of a phone, where a long one is cut. It opens a menu of the system that begins with
 * all of it, and has where the session is: its project, its host and the sessions that it comes from.
 */
export function TitleMenu(properties: TitleMenuProperties) {
	const classes = () => titleMenuClasses();

	return (
		<MenuButton
			testID="titleMenu"
			title={properties.session.title}
			items={placeItems(properties.session, properties.origins)}
			accessibilityLabel={properties.session.title}
			accessibilityHint={t("titleMenu.hint")}
			class={classes().base()}
			style={{ maxWidth: properties.room }}
			onSelect={({ id }) => properties.onOpen(id)}
		>
			{/* As the titles that the system draws in its header, which do not grow with the text size. */}
			<Text allowFontScaling={false} class={classes().title()}>
				{properties.session.title}
			</Text>
			<Icon glyph={chevronDownIcon} size={14} class={classes().arrow()} />
		</MenuButton>
	);
}
