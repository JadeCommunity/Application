import type { LineRange } from "../../../changes/comment-place";
import type { LineComments } from "../../../changes/comments";
import type { FileReading } from "../../../changes/file-reader";
import type { LineNotes } from "./patch-lines";
import type { ChangedFile, Comparison } from "jade-client";

import { Button } from "@jade/components/button";
import { computed, effect, platform, signal, Text, untracked, View } from "nsh";
import { t } from "nsh/i18n";

import { placeComment, quoteLines } from "../../../changes/comment-place";
import { measurePatch, readSides } from "../../../changes/patch";
import { explainReason } from "../../../sessions/failures";
import { AboveKeyboard } from "../../atoms/above-keyboard";
import { StateMark } from "../../atoms/state-mark";
import { SystemButton } from "../../atoms/system-button";
import { createComposerPlace } from "../../composer-place";
import { LineComment } from "../line-comment";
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

	/** The comments of the session, and what this file and this change are for them. */
	comments: LineComments;
	session: string;
	path: string;
	comparison: Comparison;

	/** A comment went away that had the keyboard. */
	onLeave: () => void;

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
	const sides = computed(() => readSides(patch() ?? ""));

	const comments = computed(() =>
		properties.comments.shown(properties.session).filter(({ file }) => file === properties.path),
	);
	const places = computed(() => comments().map((comment) => ({ comment, place: placeComment(comment, sides()) })));

	const isWritingApart = platform.desktop ? () => false : () => written() !== undefined;
	const written = computed(() => {
		const identifier = properties.comments.writing(properties.session)?.identifier;

		return comments().find((comment) => comment.identifier === identifier);
	});

	const ranges = computed(() =>
		places().flatMap(({ comment: { identifier }, place }) =>
			place.kind === "shown" ? [{ identifier, range: place.range }] : [],
		),
	);

	const writtenApart = computed(() => (isWritingApart() ? written()?.identifier : undefined));

	/** What the person writes on is not among the lines. Its own value, because each key changes the comments. */
	const isWrittenLost = computed(() => !ranges().some(({ identifier }) => identifier === written()?.identifier));

	/** Those under their lines. The one that the person writes on a phone is on the keyboard. */
	const placed = computed(() =>
		ranges().filter(({ identifier }) => !isWritingApart() || identifier !== written()?.identifier),
	);

	/** Those whose lines are not there, which stand over the others with what they are about. */
	const others = computed(() =>
		content()
			? places().flatMap(({ comment, place }) =>
					place.kind === "shown" || (isWritingApart() && comment === written()) ? [] : [comment],
				)
			: [],
	);

	const { under, spare, covered } = createComposerPlace();
	const fieldHeight = signal(0);

	const rangeOf = (identifier: string | undefined) =>
		ranges().find((candidate) => candidate.identifier === identifier)?.range;

	// Another comparison has other lines, and says nothing of whether these changed.
	effect(() => {
		if (!content()) return;

		for (const { comment, place } of places())
			if (comment.comparison === properties.comparison)
				untracked(() => properties.comments.follow(properties.session, comment.identifier, place, sides()));
	});

	const begin = (range: LineRange) => {
		const quoted = quoteLines(sides(), range);

		if (quoted)
			properties.comments.begin(properties.session, {
				...quoted,
				file: properties.path,
				comparison: properties.comparison,
			});
	};

	/** Takes the line under a new comment into it. */
	const extend = (identifier: string) => {
		const range = rangeOf(identifier);
		const quoted = range && range.end + 1 < sides()[range.side].length ? { ...range, end: range.end + 1 } : undefined;
		const lines = quoted && quoteLines(sides(), quoted);

		return lines && (() => properties.comments.moveTo(properties.session, lines));
	};

	const notes: LineNotes = {
		sides,
		placed,
		draw: (identifier, onKeyboard) => drawComment(identifier, false, onKeyboard),
		marked: computed(() => rangeOf(properties.comments.writing(properties.session)?.identifier)),
		pointed: computed(() => rangeOf(properties.comments.pointed()?.identifier)),
		onBegin: begin,
	};

	const drawComment = (identifier: string, quotes: boolean, onKeyboard?: (isThere: boolean) => void) => (
		<Each of={comments().filter((comment) => comment.identifier === identifier)} key={(comment) => comment.identifier}>
			{(comment) => (
				<LineComment
					session={properties.session}
					comment={comment()}
					comments={properties.comments}
					quotes={quotes}
					onMoreLines={extend(identifier)}
					onLeave={properties.onLeave}
					onKeyboard={onKeyboard}
				/>
			)}
		</Each>
	);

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
			<If when={others().length > 0}>
				<View class={classes().comments()}>
					<Each of={others()} key={(comment) => comment.identifier}>
						{(comment) => drawComment(comment().identifier, true)}
					</Each>
				</View>
			</If>
			<If when={size().lines > 0 ? patch() : undefined}>
				{(lines) => (
					<PatchLines
						path={properties.file.path}
						patch={lines()}
						size={size()}
						room={properties.room}
						isNarrow={properties.isNarrow}
						notes={notes}
						covered={isWritingApart() ? fieldHeight() + covered() : 0}
					/>
				)}
			</If>
			<If when={writtenApart()}>
				{(identifier) => (
					<AboveKeyboard reach={fieldHeight()} spare={spare()}>
						<View
							class={classes().writing()}
							style={{ pointerEvents: "box-none", paddingBottom: under() }}
							onLayout={({ bounds }) => fieldHeight.set(bounds.size.height)}
						>
							{drawComment(identifier(), isWrittenLost())}
						</View>
					</AboveKeyboard>
				)}
			</If>
		</View>
	);
}
