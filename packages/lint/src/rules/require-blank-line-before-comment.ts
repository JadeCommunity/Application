import type { ESTree } from "@oxlint/plugins";

import { createRule } from "../utilities/rule.ts";
import { directComments, isStatement, onNextLine } from "../utilities/syntax.ts";

const name = "require-blank-line-before-comment";

/** The last line of the statement does not start with `/` and ends with `;`, `}`, `)` or `]`. */
const endingLine = /(^|\n)[ \t]*[^/\s][^\n]*[;})\]]$/;

export const requireBlankLineBeforeComment = createRule({
	name,
	description:
		"Leave a blank line before a comment inside a body, unless it is the first line of the block or continues another comment.",
	message: "Leave a blank line before this comment",
	note: "A comment inside a body starts a new group. You can skip the blank line if the comment is on the first line of the block or directly below another comment.",
	create(context) {
		const sourceCode = context.sourceCode;

		return {
			BlockStatement(block: ESTree.BlockStatement) {
				const comments = sourceCode.getAllComments();

				for (const comment of directComments(sourceCode, block)) {
					if (comment.type === "Block" && comment.value.startsWith("*")) continue;

					// The node right before the comment is the closest statement or comment that ends before it.
					const statement = block.body.findLast((candidate) => candidate.range[1] <= comment.range[0]);
					const previousComment = comments.findLast((candidate) => candidate.range[1] <= comment.range[0]);
					if (!isStatement(statement) || (previousComment?.range[1] ?? 0) > statement.range[1]) continue;

					if (!onNextLine(sourceCode, statement.range[1], comment.range[0])) continue;

					if (endingLine.test(sourceCode.getText(statement))) context.report({ node: comment, messageId: name });
				}
			},
		};
	},
});
