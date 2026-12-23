import type { ESTree } from "@oxlint/plugins";

import { createRule } from "../utilities/rule.ts";
import { namedChildCount } from "../utilities/syntax.ts";

const name = "no-single-statement-braces";

const singleStatementTypes = new Set([
	"ExpressionStatement",
	"ReturnStatement",
	"ThrowStatement",
	"BreakStatement",
	"ContinueStatement",
]);

export const noSingleStatementBraces = createRule({
	name,
	description: "Drop braces around a single-line statement when the `if` has no `else`.",
	message: "Remove the braces around this single statement",
	note: "Drop the braces if the `if` has no `else` and its only statement is on a single line. Keep them when the statement spans several lines or the block has a comment. The fix removes them and oxfmt places the statement.",
	fixable: "code",
	create(context) {
		const sourceCode = context.sourceCode;

		return {
			IfStatement(node: ESTree.IfStatement) {
				const block = node.consequent;
				if (node.alternate !== null || block.type !== "BlockStatement") return;

				if (namedChildCount(sourceCode, block) !== 1) return;

				const statement = block.body[0];
				if (
					statement === undefined ||
					!singleStatementTypes.has(statement.type) ||
					sourceCode.getText(statement).includes("\n")
				)
					return;

				context.report({
					node,
					messageId: name,
					fix(fixer) {
						// The same rewrite as slopblock's fix: the statement moves to where the opening brace was, on its own
						// line when the brace ended its line, and the closing brace goes away.
						const parenthesis = sourceCode.getTokenBefore(block);
						if (parenthesis === null) return null;

						const replacement = sourceCode
							.getText(block)
							.replace(/^\{[ \t]*/, " ")
							.replace(/^ \n/, "\n")
							.replace(/\s*\}$/, "");

						return fixer.replaceTextRange([parenthesis.range[1], block.range[1]], replacement);
					},
				});
			},
		};
	},
});
