import type { ESTree } from "@oxlint/plugins";

import { createRule } from "../utilities/rule.ts";
import { firstLineFrom, isStatement, onNextLine } from "../utilities/syntax.ts";

const name = "require-blank-line-before-control-flow";

const controlFlowTypes = new Set([
	"IfStatement",
	"ForStatement",
	"ForInStatement",
	"ForOfStatement",
	"WhileStatement",
	"DoWhileStatement",
	"SwitchStatement",
	"TryStatement",
]);

export const requireBlankLineBeforeControlFlow = createRule({
	name,
	description:
		"Leave a blank line before a multi-line `if`, loop, `switch` or `try`, even when it checks the value declared on the line above.",
	message: "Leave a blank line before this block",
	note: "A multi-line `if`, `for`, `while`, `do`, `switch` or `try` starts a new group even when it checks the value declared on the line above.",
	create(context) {
		const sourceCode = context.sourceCode;

		return {
			BlockStatement(block: ESTree.BlockStatement) {
				for (const [index, statement] of block.body.entries()) {
					const previous = block.body[index - 1];
					if (!controlFlowTypes.has(statement.type) || !isStatement(previous)) continue;

					if (!sourceCode.getText(statement).includes("\n") || !sourceCode.getText(previous).endsWith(";")) continue;

					if (!onNextLine(sourceCode, previous.range[1], statement.range[0])) continue;

					if (/[{)][ \t]*$/.test(firstLineFrom(sourceCode, statement)))
						context.report({ node: statement, messageId: name });
				}
			},
		};
	},
});
