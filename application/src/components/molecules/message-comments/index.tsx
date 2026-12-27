import type { SentComment } from "../../../changes/comment-message";

import { Icon } from "@jade/components/icon";
import { SingleLine } from "@jade/components/single-line";
import { messageSquareIcon } from "@jade/icons";
import { Text, View } from "nsh";
import { t } from "nsh/i18n";

import { QuotedLines } from "../../atoms/quoted-lines";
import { describeCommentLines } from "../../describe-comment";
import { messageCommentsClasses } from "./classes";

/** How many of the lines of a comment show. The change of the file has all of them. */
const QUOTED_LINES = 4;

type MessageCommentsProperties = { comments: readonly SentComment[] };

/** The comments on lines of a change that went with a message, each with its file, its lines and what the person said. */
export function MessageComments(properties: MessageCommentsProperties) {
	const classes = () => messageCommentsClasses();
	const nameOf = ({ path }: SentComment) => path.slice(path.lastIndexOf("/") + 1);
	const folderOf = ({ path }: SentComment) => path.slice(0, Math.max(0, path.lastIndexOf("/")));

	return (
		<View testID="messageComments" class={classes().base()}>
			<Each of={properties.comments}>
				{(comment) => (
					<View
						testID="messageComment"
						role="group"
						accessibilityLabel={`${t("comments.label", { place: describeCommentLines(comment()) })}, ${comment().path}`}
						class={classes().comment()}
					>
						<View class={classes().head()}>
							<Icon glyph={messageSquareIcon} size={12} class={classes().icon()} />
							<Text class={classes().name()}>{nameOf(comment())}</Text>
							<If when={folderOf(comment())} else={<View class={classes().folder()} />}>
								{(folder) => <SingleLine text={folder()} cutsStart class={classes().folder()} onCutChange={() => {}} />}
							</If>
							<Text class={classes().place()}>{describeCommentLines(comment())}</Text>
						</View>
						<QuotedLines lines={comment().lines} most={QUOTED_LINES} />
						<If when={comment().isOutdated}>
							<Text class={classes().outdated()}>{t("comments.outdated")}</Text>
						</If>
						<View selectable>
							<Text class={classes().text()}>{comment().text}</Text>
						</View>
					</View>
				)}
			</Each>
		</View>
	);
}
