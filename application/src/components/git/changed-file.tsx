import type { ChangedFile as File, LineComment } from "./git-tools";
import type { DiffLineRange } from "nsh/base";

import { Button } from "@jade/components/button";
import { Icon } from "@jade/components/icon";
import { IconButton } from "@jade/components/icon-button";
import { SingleLine } from "@jade/components/single-line";
import { messageSquareIcon, plusIcon, xIcon } from "@jade/icons";
import { computed, signal, Text, View } from "nsh";
import { Button as BaseButton, DiffView, Input } from "nsh/base";
import { t } from "nsh/i18n";

import { formatCount } from "../../sessions/format";
import { OpeningArrow } from "../atoms/opening-arrow";
import { changedFileClasses } from "./classes";
import { LineCounts } from "./line-counts";

const DRAFT = "draft";

/** `DiffView` gives what stands in it the font of the code. */
const COMMENT_FONT = { fontFamily: "system-ui" };

type ChangedFileProperties = {
	file: File;
	isOther?: boolean;
	isOpen: boolean;
	comments: readonly LineComment[];
	onOpenChange: (isOpen: boolean) => void;
	onComment: (side: "old" | "new", line: number, text: string) => void;
	onRemoveComment: (identifier: string) => void;
};

/** A file that changed, on a line that opens to its change. A press on the number of a line begins a comment there. */
export function ChangedFile(properties: ChangedFileProperties) {
	const classes = () => changedFileClasses({ isOther: properties.isOther });
	const drafting = signal<DiffLineRange | null>(null);
	const text = signal("");

	const name = () => properties.file.path.slice(properties.file.path.lastIndexOf("/") + 1);
	const folder = () => properties.file.path.slice(0, Math.max(0, properties.file.path.lastIndexOf("/")));

	const annotations = computed(() => {
		const written = drafting();

		return [
			...properties.comments.map(({ identifier, side, line }) => ({ id: identifier, side, line })),
			...(written ? [{ id: DRAFT, side: written.side, line: written.end }] : []),
		];
	});

	const save = () => {
		const written = drafting();

		if (written && text().trim() !== "") properties.onComment(written.side, written.end, text().trim());

		drafting.set(null);
		text.set("");
	};

	const drawDraft = () => (
		<View class={classes().comment()}>
			<Input
				testID="comment"
				multiline
				autoFocus
				value={text()}
				placeholder={t("git.comment.placeholder")}
				accessibilityLabel={t("git.comment.placeholder")}
				class={classes().commentInput()}
				style={COMMENT_FONT}
				onChange={({ value }) => text.set(value)}
			/>
			<View class={classes().commentButtons()}>
				<Button label={t("git.comment.cancel")} onPress={() => drafting.set(null)} />
				<Button variant="primary" label={t("git.comment.add")} disabled={text().trim() === ""} onPress={save} />
			</View>
		</View>
	);

	const drawComment = (identifier: string) => {
		const comment = () => properties.comments.find((candidate) => candidate.identifier === identifier);

		return (
			<View class={classes().comment()}>
				<View class={classes().commentHead()}>
					<Icon glyph={messageSquareIcon} size={12} class={classes().commentIcon()} />
					<Text class={classes().commentWho()} style={COMMENT_FONT}>
						{t("git.comment.waits")}
					</Text>
					<IconButton
						icon={xIcon}
						label={t("git.comment.remove")}
						onPress={() => properties.onRemoveComment(identifier)}
					/>
				</View>
				<Text class={classes().commentText()} style={COMMENT_FONT}>
					{comment()?.text ?? ""}
				</Text>
			</View>
		);
	};

	return (
		<View class={classes().base()}>
			<BaseButton
				testID={`changed/${properties.file.path}`}
				expanded={properties.isOpen}
				accessibilityLabel={properties.file.path}
				class={classes().line()}
				onPress={() => properties.onOpenChange(!properties.isOpen)}
			>
				<SingleLine text={name()} class={classes().name()} onCutChange={() => {}} />
				<If when={folder() !== ""} else={<View class={classes().space()} />}>
					<SingleLine text={folder()} class={classes().folder()} onCutChange={() => {}} />
				</If>
				<If when={properties.comments.length > 0}>
					<View class={classes().comments()}>
						<Icon glyph={messageSquareIcon} size={12} class={classes().commentIcon()} />
						<Text class={classes().commentCount()}>{formatCount(properties.comments.length)}</Text>
					</View>
				</If>
				<If when={properties.file.status !== "modified"}>
					<Text class={classes().status()}>{t(`git.status.${properties.file.status}`)}</Text>
				</If>
				<LineCounts added={properties.file.added} removed={properties.file.removed} />
				<OpeningArrow isOpen={properties.isOpen} />
			</BaseButton>
			<If when={properties.isOpen}>
				<View class={classes().change()}>
					<DiffView
						testID="changedLines"
						oldValue={properties.file.oldText ?? ""}
						newValue={properties.file.newText ?? ""}
						language={properties.file.path}
						layout="unified"
						indicators="classic"
						softWrap
						fontSize={12}
						annotations={annotations()}
						renderAnnotation={({ id }) => (id === DRAFT ? drawDraft() : drawComment(id))}
						onLineNumberPress={({ line }) => drafting.set({ side: line.side, start: line.line, end: line.line })}
						renderAddAnnotation={(range) => (
							<BaseButton
								accessibilityLabel={t("git.comment.begin")}
								class={classes().add()}
								onPress={() => drafting.set(range)}
							>
								<Icon glyph={plusIcon} size={12} class={classes().addIcon()} />
							</BaseButton>
						)}
						style={{ maxHeight: 420 }}
					/>
				</View>
			</If>
		</View>
	);
}
