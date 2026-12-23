import { Field } from "@jade/components/field";
import { IconButton } from "@jade/components/icon-button";
import { arrowUpIcon } from "@jade/icons";
import { Text, View } from "nsh";
import { t } from "nsh/i18n";

import { composerClasses } from "./classes";

type ComposerProperties = {
	/** The names of the model and of the effort that answer. */
	model: string;
	effort: string;

	/** What the person wrote and did not send. */
	draft: string;
	onDraftChange: (text: string) => void;

	/** Takes the focus as it shows. */
	autoFocus?: boolean;

	/** Shows the whole draft, on as many lines as it needs. Return then starts a line, and only the button sends. */
	multiline?: boolean;

	/** The owner of the draft clears it. */
	onSend: (text: string) => void;
};

export function Composer(properties: ComposerProperties) {
	const classes = () => composerClasses();
	const isEmpty = () => properties.draft.trim() === "";

	const send = () => {
		if (!isEmpty()) properties.onSend(properties.draft.trim());
	};

	return (
		<Field
			value={properties.draft}
			label={t("composer.prompt.label")}
			placeholder={t("composer.prompt.placeholder")}
			end={
				<View class={classes().controls()}>
					<Text class={classes().model()}>{properties.model}</Text>
					<Text class={classes().effort()}>{properties.effort}</Text>
					<IconButton
						icon={arrowUpIcon}
						label={t("composer.send")}
						variant="primary"
						disabled={isEmpty()}
						onPress={send}
					/>
				</View>
			}
			testID="composer"
			class={classes().base()}
			inputClass={classes().prompt()}
			multiline={properties.multiline}
			autoFocus={properties.autoFocus}
			onChange={properties.onDraftChange}
			onSubmit={send}
		/>
	);
}
