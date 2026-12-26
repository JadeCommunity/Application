import type { JSX, ViewRef } from "nsh";
import type { MarkdownOptions, TextViewBlock } from "nsh/base";

import { ScrollRegion } from "@jade/components/scroll-region";
import { computed, View } from "nsh";
import { TextView } from "nsh/base";
import { t } from "nsh/i18n";

import { openWebPage } from "../../../links/web";
import { formattedTextClasses } from "./classes";
import { CodeBlock } from "./code-block";
import { readTables, TABLE } from "./tables";

type FormattedTextProperties = {
	/** The text, in Markdown. */
	text: string;

	/** Whether the agent is still writing it. The marks that it has not closed yet then show as if it had. */
	isGrowing?: boolean;

	/**
	 * Shows every word of it, for a text that the person decides about: HTML as it is written, where a browser leaves comments
	 * out and folds details, and each line of code in full, which then does not scroll.
	 */
	showsAll?: boolean;

	/** The size and the color of the text, as classes. */
	class?: string;

	/** The keyboard came to a block of code or to a table, which can be out of sight. */
	onReach?: (block: ViewRef) => void;
};

type TableProperties = Pick<FormattedTextProperties, "onReach"> & {
	children: JSX.Element;
};

/** The room of a table, which scrolls sideways when the table is wider. */
function TableRoom(properties: TableProperties) {
	let room: ViewRef | undefined;

	return (
		<View ref={(element) => (room = element)} testID="table" onFocusIn={() => room && properties.onReach?.(room)}>
			<ScrollRegion horizontal label={t("table.label")}>
				{properties.children}
			</ScrollRegion>
		</View>
	);
}

// Agents end a line where they mean it, as in a verse or an address.
const OPTIONS: MarkdownOptions = { preserveLineBreaks: true };

/**
 * What an agent wrote, with its headings, lists, code and tables. A table and a block of code that are wider than the text
 * scroll sideways. While the text grows NSH draws them, so that each piece changes only the last block.
 */
export function FormattedText(properties: FormattedTextProperties) {
	const classes = () => formattedTextClasses();
	const options = (): MarkdownOptions => ({ ...OPTIONS, html: properties.showsAll !== true });
	const document = computed(() => (properties.isGrowing ? undefined : readTables(properties.text, options())));

	const parts = () => ({
		heading: classes().heading(),
		heading1: classes().heading1(),
		heading2: classes().heading2(),
		heading3: classes().headingBelow(),
		heading4: classes().headingBelow(),
		heading5: classes().headingBelow(),
		heading6: classes().headingBelow(),
		codeBlock: classes().codeBlock(),
		tableCell: classes().tableCell(),
		taskMarker: classes().box(),
		alert: classes().box(),
		mathBlock: classes().box(),
	});

	const openLink = ({ url }: { url: string }) => openWebPage(url);

	return (
		<TextView
			markdown={document() ? undefined : properties.text}
			document={document()}
			options={{ ...options(), streaming: properties.isGrowing }}
			selectable
			onLinkPress={openLink}
			class={classes().base({ class: properties.class })}
			classes={parts()}
			renderCodeBlock={
				properties.isGrowing
					? undefined
					: (code) => (
							<CodeBlock
								code={code}
								class={properties.class}
								wraps={properties.showsAll}
								onReach={properties.onReach}
							/>
						)
			}
			renderCustom={(node) =>
				node.name === TABLE && (
					<TableRoom onReach={properties.onReach}>
						<TextView
							document={{ blocks: [node.data as TextViewBlock] }}
							selectable
							onLinkPress={openLink}
							class={classes().table({ class: properties.class })}
							classes={parts()}
						/>
					</TableRoom>
				)
			}
		/>
	);
}
