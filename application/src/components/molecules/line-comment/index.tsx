import type { LineComment as Comment, LineComments } from "../../../changes/comments";
import type { ViewRef } from "nsh";

import { Button } from "@jade/components/button";
import { Field } from "@jade/components/field";
import { Icon } from "@jade/components/icon";
import { IconButton } from "@jade/components/icon-button";
import { messageSquareIcon, pencilIcon, triangleAlertIcon, xIcon } from "@jade/icons";
import { cleanup, computed, effect, inputModality, platform, Text, untracked, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { t } from "nsh/i18n";

import { QuotedLines } from "../../atoms/quoted-lines";
import { describeCommentLines } from "../../describe-comment";
import { lineCommentClasses } from "./classes";

/** How many of its lines a comment quotes at most, when they do not stand over it. */
const QUOTED_LINES = 4;

type LineCommentProperties = {
	session: string;
	comment: Comment;
	comments: LineComments;

	/** Quotes the lines, because those over it are not the ones that it is about. The path names a file that is not open. */
	quotes?: boolean;
	path?: string;

	/** Takes the line below into a new comment, as a finger cannot drag over the numbers. */
	onMoreLines?: () => void;

	/** The comment went away with the keyboard on it. */
	onLeave: () => void;

	/** The keyboard came into the card, or left it. */
	onKeyboard?: (isThere: boolean) => void;
};

/** A comment on lines of a change: a field while the person writes, and then what waits for the next message. */
export function LineComment(properties: LineCommentProperties) {
	const { session, comments } = properties;
	const isTouch = !platform.desktop;
	const { identifier } = untracked(() => properties.comment);
	const isWriting = computed(() => comments.writing(session)?.identifier === identifier);
	const isNew = computed(() => comments.writing(session)?.isNew === true);
	const isEmpty = () => properties.comment.text.trim() === "";
	const isPointed = computed(() => comments.pointed()?.identifier === identifier);
	const classes = () => lineCommentClasses({ isOutdated: properties.comment.isOutdated, isTouch });
	const place = () => describeCommentLines(properties.comment);
	let card: ViewRef | undefined;
	let changeButton: ViewRef | undefined;

	const leave = (close: () => void) => {
		const isKeyboard = inputModality() === "keyboard";

		close();

		if (!isKeyboard) return;

		// The buttons come once the field is gone.
		setTimeout(() => {
			const isThere = comments.of(session).some((comment) => comment.identifier === identifier);

			if (isThere) return changeButton?.focus();

			properties.onLeave();
		}, 0);
	};

	const finish = () => leave(() => comments.finish(session));

	/** Escape takes nothing away that the person wrote. The button does, which says so. */
	const escape = () => {
		if (!comments.hasChanged(session)) leave(() => comments.cancel(session));
	};

	// The person asked for it from the composer. Its place is known in the next layout.
	effect(() => {
		if (!isPointed()) return;

		const timer = setTimeout(() => {
			card?.reveal({ vertical: "center", animated: false });

			if (inputModality() === "keyboard") changeButton?.focus();

			comments.endPoint();
		}, 50);

		cleanup(() => clearTimeout(timer));
	});

	// It can open under the last line in sight.
	effect(() => {
		if (!isWriting()) return;

		const timer = setTimeout(() => card?.reveal({ vertical: "nearest", animated: false }), 50);

		cleanup(() => clearTimeout(timer));
	});

	cleanup(() => properties.onKeyboard?.(false));

	const drawField = () => (
		<>
			<Field
				testID="commentField"
				value={properties.comment.text}
				label={t("comments.label", { place: place() })}
				placeholder={t("comments.placeholder")}
				multiline
				autoFocus
				returnStartsLine={isTouch}
				class={classes().field()}
				inputClass={classes().input()}
				onChange={(written) => comments.write(session, written)}
				onSubmit={() => {
					if (!isEmpty()) finish();
				}}
				onEscape={escape}
			/>
			<View class={classes().foot()}>
				<Button label={t("comments.cancel")} onPress={() => leave(() => comments.cancel(session))} />
				<Button
					variant="primary"
					label={t(isNew() ? "comments.add" : "comments.save")}
					disabled={isEmpty()}
					onPress={finish}
				/>
			</View>
		</>
	);

	return (
		<View
			ref={(element) => (card = element)}
			testID="lineComment"
			role="group"
			accessibilityLabel={t("comments.label", { place: place() })}
			class={classes().base()}
			onFocusIn={() => properties.onKeyboard?.(true)}
			onFocusOut={() => properties.onKeyboard?.(false)}
		>
			<View class={classes().head()}>
				<Icon
					glyph={properties.comment.isOutdated ? triangleAlertIcon : messageSquareIcon}
					size={12}
					class={classes().icon()}
				/>
				<View class={classes().texts()}>
					<If when={properties.path}>{(path) => <Text class={classes().path()}>{path()}</Text>}</If>
					<Text class={classes().place()}>
						{[
							place(),
							...(properties.comment.isOutdated ? [t("comments.outdated")] : []),
							...(isWriting() || properties.comment.isOutdated ? [] : [t("comments.waits")]),
						].join(" · ")}
					</Text>
				</View>
				<If when={isTouch && isWriting() && isNew() ? properties.onMoreLines : undefined}>
					{(extend) => (
						<BaseButton accessibilityLabel={t("comments.moreLines")} class={classes().more()} onPress={extend()}>
							<Text class={classes().moreText()}>{t("comments.moreLines")}</Text>
						</BaseButton>
					)}
				</If>
				<If when={!isWriting()}>
					<View class={classes().buttons()}>
						<IconButton
							ref={(element) => (changeButton = element)}
							icon={pencilIcon}
							label={t("comments.change")}
							onPress={() => comments.change(session, identifier)}
						/>
						<IconButton
							icon={xIcon}
							label={t("comments.remove")}
							onPress={() => leave(() => comments.remove(session, identifier))}
						/>
					</View>
				</If>
			</View>
			<If when={properties.quotes}>
				<QuotedLines lines={properties.comment.lines} most={QUOTED_LINES} />
			</If>
			<If when={isWriting()} else={<Text class={classes().text()}>{properties.comment.text}</Text>}>
				{drawField()}
			</If>
		</View>
	);
}
