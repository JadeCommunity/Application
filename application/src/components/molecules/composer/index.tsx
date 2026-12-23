import { IconButton } from "@jade/components/icon-button";
import { arrowUpIcon } from "@jade/icons";
import { signal, Text, View } from "nsh";
import { Input } from "nsh/base";

import { composerClasses } from "./classes";

type ComposerProperties = {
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
				placeholder="Ask the agent"
				accessibilityLabel="Prompt"
				class={classes().prompt()}
			/>
			<View class={classes().controls()}>
				<Text class={classes().model()}>Opus 5.5</Text>
				<Text class={classes().effort()}>High</Text>
				<IconButton icon={arrowUpIcon} label="Send" variant="primary" disabled={isEmpty()} onPress={send} />
			</View>
		</View>
	);
}
