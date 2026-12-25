import type { DraftRow as Draft } from "../../../sessions/draft-rows";
import type { RowStop } from "../listed-session";

import { Icon } from "@jade/components/icon";
import { pencilIcon, trash2Icon, undo2Icon } from "@jade/icons";
import { Text, View } from "nsh";
import { ContextMenu, MenuItem } from "nsh/base";
import { t } from "nsh/i18n";

import { ListedSession } from "../listed-session";
import { draftRowClasses } from "./classes";

type DraftRowProperties = RowStop & {
	draft: Draft;
	selected: boolean;

	/** The session starts now, so it is too late to delete it. */
	isStarting: boolean;

	onPress: () => void;
	onDelete: () => void;
	onRestore: () => void;
};

/**
 * A session in the list that was not sent, which its pencil says. It is deleted from the menu of the row, with Delete, or
 * with the button that shows under the pointer and with the keyboard. The row stays then, and its button brings the draft
 * back.
 */
export function DraftRow(properties: DraftRowProperties) {
	const classes = () => draftRowClasses();
	const isDeleted = () => properties.draft.isDeleted;
	const showsDraft = () => properties.draft.isWritten && !isDeleted();

	/** What the button does. A new session without anything in it goes by itself. */
	const action = () => {
		if (isDeleted()) return { label: t("draftRow.restore"), icon: undo2Icon, run: properties.onRestore };

		if (!properties.draft.isWritten || properties.isStarting) return undefined;

		return { label: t("draftRow.delete"), icon: trash2Icon, run: properties.onDelete };
	};

	const deleteIt = () => {
		if (!isDeleted()) action()?.run();
	};

	return (
		<ListedSession
			testID="draftRow"
			session={properties.draft}
			selected={properties.selected}
			left={isDeleted()}
			stop={properties.stop}
			stops={properties.stops}
			state={isDeleted() ? t("draftRow.deleted") : undefined}
			notes={showsDraft() ? [t("sessionRow.draft")] : []}
			marks={(look) => (
				<>
					<If when={isDeleted()}>
						<Text class={look().age()}>{t("draftRow.deleted")}</Text>
					</If>
					<If when={showsDraft()}>
						<View class={look().marks()}>
							<Icon glyph={pencilIcon} size={12} class={look().draft()} />
						</View>
					</If>
				</>
			)}
			action={action()}
			keys={{ backspace: deleteIt, delete: deleteIt }}
			around={(session) => (
				<ContextMenu
					popupClass={classes().menu()}
					popupEndingClass={classes().menuEnding()}
					disabled={action() === undefined}
					trigger={session()}
				>
					<If when={action()}>
						{(shown) => (
							<MenuItem class={classes().menuItem()} onSelect={() => shown().run()}>
								<Icon glyph={shown().icon} size={14} class={classes().menuIcon()} />
								<Text class={classes().menuText()}>{shown().label}</Text>
							</MenuItem>
						)}
					</If>
				</ContextMenu>
			)}
			onPress={properties.onPress}
		/>
	);
}
