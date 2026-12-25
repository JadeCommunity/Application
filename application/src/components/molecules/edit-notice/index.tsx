import type { PromptEdit } from "../../../sessions/queue";

import { Icon } from "@jade/components/icon";
import { IconButton } from "@jade/components/icon-button";
import { pencilIcon, triangleAlertIcon, xIcon } from "@jade/icons";
import { announce, computed, effect, Text, untracked, View } from "nsh";
import { t } from "nsh/i18n";

import { editNoticeClasses } from "./classes";

type EditNoticeProperties = {
	edit: Pick<PromptEdit, "ending">;
	onCancel: () => void;
};

/** Says over the text of a composer that it is the one of a prompt in the queue, or that the prompt left meanwhile. */
export function EditNotice(properties: EditNoticeProperties) {
	const ending = computed(() => properties.edit.ending);
	const classes = () => editNoticeClasses({ hasLeft: ending() !== undefined });
	const text = () => {
		const reason = ending();

		return t(reason === undefined ? "queue.edit.title" : `queue.edit.${reason}`);
	};

	// The field has the first of the texts as its label.
	effect(() => {
		if (ending() !== undefined) untracked(() => announce(text()));
	});

	return (
		<View testID="editNotice" class={classes().base()}>
			<Icon glyph={ending() === undefined ? pencilIcon : triangleAlertIcon} size={14} class={classes().icon()} />
			<Text class={classes().text()}>{text()}</Text>
			<IconButton
				icon={xIcon}
				label={t(ending() === undefined ? "queue.edit.cancel" : "queue.edit.discard")}
				tooltipPlacement="top"
				class={classes().cancel()}
				onPress={properties.onCancel}
			/>
		</View>
	);
}
