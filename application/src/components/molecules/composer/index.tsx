import { Field } from "@jade/components/field";
import { IconButton } from "@jade/components/icon-button";
import { arrowUpIcon } from "@jade/icons";
import { signal, Text, View } from "nsh";
import { t } from "nsh/i18n";

import { composerClasses } from "./classes";

type ComposerProperties = {
	/** The names of the model and of the effort that answer. */
	model: string;
	effort: string;

	onSend: (text: string) => void;
};

export function Composer(properties: ComposerProperties) {
	const classes = () => composerClasses();
	const draft = signal("");
	const isEmpty = () => draft().trim() === "";

	const send = () => {
		if (isEmpty()) return;

		properties.onSend(draft().trim());
		draft.set("");
	};

	return (
		<Field
			value={draft()}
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
			onChange={(text) => draft.set(text)}
			onSubmit={send}
		/>
	);
}
