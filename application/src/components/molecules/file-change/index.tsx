import type { FileReading } from "../../../changes/file-reader";
import type { ChangedFile } from "jade-client";

import { Button } from "@jade/components/button";
import { computed, platform, Text, View } from "nsh";
import { t } from "nsh/i18n";

import { measurePatch } from "../../../changes/patch";
import { explainReason } from "../../../sessions/failures";
import { StateMark } from "../../atoms/state-mark";
import { SystemButton } from "../../atoms/system-button";
import { fileChangeClasses } from "./classes";
import { PatchLines } from "./patch-lines";

type FileChangeProperties = {
	file: ChangedFile;

	/** What there is of its change. Without one it is on its way. */
	reading?: FileReading;

	/** The most height of its lines, in points. Without it they fill the view around them. */
	room?: number;

	/** The view is too narrow for the numbers of the lines before and after. */
	isNarrow: boolean;

	onRetry: () => void;
};

/** What changed in a file, line by line, or in a sentence why no line shows. */
export function FileChange(properties: FileChangeProperties) {
	const classes = () => fileChangeClasses({ isPage: properties.room === undefined });
	const content = computed(() => properties.reading?.content);

	const patch = computed(() => {
		const shown = content();

		return shown?.type === "patch" ? shown.patch : undefined;
	});

	const size = computed(() => measurePatch(patch() ?? ""));

	/** Why there are no lines. A kind of content that only a newer host has says nothing about itself. */
	const sentence = () => {
		const shown = content();

		if (!shown) return undefined;

		if (shown.type === "patch") return size().lines === 0 ? t("changes.file.sameContent") : undefined;

		if (shown.type === "binary" || shown.type === "tooLarge" || shown.type === "gone")
			return t(`changes.file.${shown.type}`);

		return t("changes.file.unknown");
	};

	const drawRetry = () =>
		platform.desktop ? (
			<Button label={t("changes.retry")} onPress={properties.onRetry} />
		) : (
			<SystemButton
				testID="readAgain"
				tone="quiet"
				label={t("changes.retry")}
				title={t("changes.retry")}
				symbol="arrow.clockwise"
				onPress={properties.onRetry}
			/>
		);

	return (
		<View testID="fileChange" class={classes().base()}>
			<If when={properties.file.oldPath}>
				{(oldPath) => (
					<View selectable>
						<Text class={classes().note()}>{t("changes.file.before", { path: oldPath() })}</Text>
					</View>
				)}
			</If>
			<If when={properties.reading?.failure}>
				{(failure) => (
					<View class={classes().problem()}>
						<Text class={classes().problemText()}>
							{t("changes.file.failed", { reason: explainReason(failure()) })}
						</Text>
						{drawRetry()}
					</View>
				)}
			</If>
			<If when={!properties.reading}>
				<View class={classes().waiting()}>
					<StateMark standing="working" />
					<Text class={classes().sentence()}>{t("changes.file.loading")}</Text>
				</View>
			</If>
			<If when={sentence()}>{(words) => <Text class={classes().note()}>{words()}</Text>}</If>
			<If when={size().lines > 0 ? patch() : undefined}>
				{(lines) => (
					<PatchLines
						path={properties.file.path}
						patch={lines()}
						size={size()}
						room={properties.room}
						isNarrow={properties.isNarrow}
					/>
				)}
			</If>
		</View>
	);
}
