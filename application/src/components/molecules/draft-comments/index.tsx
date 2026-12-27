import type { CommentWords } from "../../../changes/comment-message";

import { Icon } from "@jade/components/icon";
import { IconButton } from "@jade/components/icon-button";
import { SingleLine } from "@jade/components/single-line";
import { messageSquareIcon, xIcon } from "@jade/icons";
import { Scroll, signal, Text, View } from "nsh";
import { Button } from "nsh/base";
import { t } from "nsh/i18n";

import { OpeningArrow } from "../../atoms/opening-arrow";
import { countComments, describeCommentLines } from "../../describe-comment";
import { draftCommentsClasses } from "./classes";

/** A comment that goes with the message, as its row shows it. */
export type WaitingComment = Pick<CommentWords, "side" | "start" | "end" | "text" | "isOutdated"> & {
	identifier: string;
	path: string;
};

/** The comments of a composer. Those of a prompt that the host has already only show. */
export type ComposerComments = {
	comments: readonly WaitingComment[];

	/** Shows one of them in the change of its file. */
	onPoint?: (identifier: string) => void;
	onRemove?: (identifier: string) => void;
	onRemoveAll?: () => void;
};

type DraftCommentsProperties = ComposerComments & {
	/** What had the keyboard or a press is gone, and the caret would be nowhere. */
	onLeave: () => void;
};

/** Says over the text of a composer how many comments go with the message, and opens to each of them. */
export function DraftComments(properties: DraftCommentsProperties) {
	const isOpen = signal(false);
	const classes = () => draftCommentsClasses();
	const nameOf = (path: string) => path.slice(path.lastIndexOf("/") + 1);

	const placeOf = (comment: WaitingComment) =>
		[nameOf(comment.path), describeCommentLines(comment), ...(comment.isOutdated ? [t("comments.outdated")] : [])].join(
			" · ",
		);

	return (
		<View testID="draftComments" class={classes().base()}>
			<View class={classes().line()}>
				<Button
					testID="commentSummary"
					expanded={isOpen()}
					accessibilityLabel={countComments(properties.comments.length, "waiting")}
					accessibilityHint={t(isOpen() ? "comments.hide" : "comments.show")}
					class={classes().summary()}
					onPress={() => isOpen.set(!isOpen())}
				>
					<Icon glyph={messageSquareIcon} size={14} class={classes().icon()} />
					<Text class={classes().text()}>{countComments(properties.comments.length, "waiting")}</Text>
					<OpeningArrow isOpen={isOpen()} />
				</Button>
				<If when={isOpen() ? undefined : properties.onRemoveAll}>
					{(removeAll) => (
						<IconButton
							icon={xIcon}
							label={t(properties.comments.length === 1 ? "comments.remove" : "comments.removeAll")}
							tooltipPlacement="top"
							onPress={() => {
								removeAll()();
								properties.onLeave();
							}}
						/>
					)}
				</If>
			</View>
			<If when={isOpen()}>
				<Scroll keyboardShouldPersistTaps="handled" class={classes().list()}>
					<Each of={properties.comments} key={(comment) => comment.identifier}>
						{(comment) => (
							<View testID="draftComment" class={classes().row()}>
								<Button
									disabled={!properties.onPoint}
									accessibilityLabel={`${placeOf(comment())}. ${comment().text}`}
									accessibilityHint={properties.onPoint && t("comments.point", { path: comment().path })}
									class={classes().comment()}
									onPress={() => properties.onPoint?.(comment().identifier)}
								>
									<Text class={draftCommentsClasses({ isOutdated: comment().isOutdated }).place()}>
										{placeOf(comment())}
									</Text>
									<SingleLine
										text={comment().text.trim().replaceAll(/\s+/g, " ")}
										class={classes().words()}
										onCutChange={() => {}}
									/>
								</Button>
								<If when={properties.onRemove}>
									{(remove) => (
										<IconButton
											icon={xIcon}
											label={t("comments.remove")}
											onPress={() => {
												remove()(comment().identifier);
												properties.onLeave();
											}}
										/>
									)}
								</If>
							</View>
						)}
					</Each>
				</Scroll>
			</If>
		</View>
	);
}
