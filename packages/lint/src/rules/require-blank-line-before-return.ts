import type { ESTree } from "@oxlint/plugins";

import { createRule } from "../utilities/rule.ts";
import { directComments, isFunctionBody } from "../utilities/syntax.ts";

const name = "require-blank-line-before-return";

export const requireBlankLineBeforeReturn = createRule({
	name,
	description:
		"Separate the final `return` of a function or closure body from the statements above it, even when the body has two statements. `if` bodies are skipped.",
	message: "Leave a blank line before the final return",
	note: "Even a two-statement function or closure body needs a blank line before its final return. In nested blocks such as `if` bodies, the return can stay next to the statement it belongs to.",
	create(context) {
		const sourceCode = context.sourceCode;

		return {
			ReturnStatement(node: ESTree.ReturnStatement) {
				const block = node.parent;
				if (block.type !== "BlockStatement" || !isFunctionBody(block) || block.body.at(-1) !== node) return;

				if (directComments(sourceCode, block).some((comment) => comment.range[0] > node.range[1])) return;

				const before = sourceCode.text.slice(block.range[0], node.range[0]);
				const after = sourceCode.text.slice(node.range[0], block.range[1]);

				if (/[;}][ \t]*\r?\n[ \t]*$/.test(before) && /^return\b[^;]*;?\s*\}$/.test(after))
					context.report({ node, messageId: name });
			},
		};
	},
});
