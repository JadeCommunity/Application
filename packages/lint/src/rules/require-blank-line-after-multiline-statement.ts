import type { ESTree } from "@oxlint/plugins";

import { createRule } from "../utilities/rule.ts";
import { firstLineFrom, isStatement, onNextLine } from "../utilities/syntax.ts";

const name = "require-blank-line-after-multiline-statement";

/** The last line closes a block (`}`, `};`) or ends a continuation line with `;`, such as `);` or `.map(...);`. */
const closingLine = /\n[ \t]*(\};?|[)\]}][^\n]*;|\.[^\n]*;)$/;

/** An if or loop without braces whose body is on the next line. */
const unbracedBody = /^(if|for|while)\b[^\n{]*\)[ \t]*\n[ \t]*[^\s{][^\n]*;$/;

/** The line after it starts a statement, and is not the start of an arrow function. */
const nextStatementLine = /^[A-Za-z_$(*&[]([^=\n]|=[^>\n])*=?$/;

export const requireBlankLineAfterMultilineStatement = createRule({
	name,
	description:
		"Leave a blank line after a multi-line statement, such as a control-flow block, an `if` or loop without braces, a method chain or a multi-line literal.",
	message: "Leave a blank line after this multi-line statement",
	note: "A multi-line `if`, loop, `switch`, `try`, literal or method chain ends a group of statements. An `if` or loop without braces counts if its body is on the next line.",
	create(context) {
		const sourceCode = context.sourceCode;

		return {
			BlockStatement(block: ESTree.BlockStatement) {
				for (const [index, statement] of block.body.entries()) {
					const next = block.body[index + 1];
					if (!isStatement(statement) || !isStatement(next)) continue;

					if (!onNextLine(sourceCode, statement.range[1], next.range[0])) continue;

					const text = sourceCode.getText(statement);
					if (!closingLine.test(text) && !unbracedBody.test(text)) continue;

					if (nextStatementLine.test(firstLineFrom(sourceCode, next)))
						context.report({ node: statement, messageId: name });
				}
			},
		};
	},
});
