import type { MarkdownOptions, TextViewBlock, TextViewDocument } from "nsh/base";

import { TextView } from "nsh/base";

/** The node that stands for a table, which `FormattedText` draws itself. */
export const TABLE = "table";

/** The line under the head of a table, such as `| --- | :-: |`. A text without one has no table. */
const TABLE_LINE = /^[\s>]*(?:\|[ \t]*:?-+:?[ \t]*)+\|?[ \t]*$|^[\s>]*:?-+:?[ \t]*(?:\|[ \t]*:?-+:?[ \t]*)+\|?[ \t]*$/m;

function replaceTables(blocks: TextViewBlock[]): TextViewBlock[] {
	return blocks.map((block): TextViewBlock => {
		switch (block.type) {
			case "table":
				return { type: "custom", name: TABLE, data: block };
			case "blockquote":
			case "details":
				return { ...block, children: replaceTables(block.children) };
			case "list":
				return {
					...block,
					items: block.items.map((item) => ({ ...item, children: replaceTables(item.children) })),
				};
			default:
				return block;
		}
	});
}

/** The document of a text in Markdown that has a table, with a node for each one, or nothing for any other text. */
export function readTables(markdown: string, options: MarkdownOptions): TextViewDocument | undefined {
	if (!TABLE_LINE.test(markdown)) return undefined;

	const document = TextView.parse(markdown, options);

	return { ...document, blocks: replaceTables(document.blocks) };
}
