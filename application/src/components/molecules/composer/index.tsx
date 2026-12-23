import { IconButton } from "@jade/components/icon-button";
import { arrowUpIcon } from "@jade/icons";
import { signal, Text, View } from "nsh";
import { Input } from "nsh/base";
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
		<View class={classes().base()}>
			<Input
				value={draft()}
				onChange={({ value }) => draft.set(value)}
				onSubmit={send}
				placeholder={t("composer.prompt.placeholder")}
				accessibilityLabel={t("composer.prompt.label")}
				class={classes().prompt()}
			/>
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
		</View>
	);
}
