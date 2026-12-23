import { IconButton } from "@jade/components/icon-button";
import { arrowUpIcon } from "@jade/icons";
import { signal, Text, View } from "nsh";
import { Input } from "nsh/base";

import { classes } from "./classes";

type ComposerProperties = {
	onSend: (text: string) => void;
};

const styles = classes();

export function Composer(properties: ComposerProperties) {
	const draft = signal("");
	const isEmpty = () => draft().trim() === "";

	const send = () => {
		if (isEmpty()) return;

		properties.onSend(draft().trim());
		draft.set("");
	};

	return (
		<View class={styles.composer()}>
			<Input
				value={draft()}
				onChange={({ value }) => draft.set(value)}
				onSubmit={send}
				placeholder="Ask the agent"
				accessibilityLabel="Prompt"
				class={styles.prompt()}
			/>
			<View class={styles.controls()}>
				<Text class={styles.model()}>Opus 5.5</Text>
				<Text class={styles.effort()}>High</Text>
				<IconButton icon={arrowUpIcon} label="Send" variant="primary" disabled={isEmpty()} onPress={send} />
			</View>
		</View>
	);
}
