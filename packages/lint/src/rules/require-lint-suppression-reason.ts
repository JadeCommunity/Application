import { createRule } from "../utilities/rule.ts";
import { commentText } from "../utilities/syntax.ts";

const name = "require-lint-suppression-reason";

/** slopblock's directives, plus oxlint's own, which this repository's linter reads. */
const lineDirective = /(eslint|oxlint)-disable-(next-)?line|@ts-ignore|@ts-expect-error/;
const reason = /\s--\s+\S|@ts-expect-error[:\s]+\S/;
const anyDirective = /(eslint|oxlint)-disable|@ts-/;

export const requireLintSuppressionReason = createRule({
	name,
	description:
		"Give a reason for each suppression: `oxlint-disable-next-line`, `eslint-disable-next-line` or `@ts-expect-error`.",
	message: "Document the reason for this lint suppression",
	note: "Write the reason after the directive, as in `// oxlint-disable-next-line no-console -- startup banner` or `// @ts-expect-error the generated types miss this field`, or in a comment on the line above.",
	create(context) {
		const sourceCode = context.sourceCode;

		return {
			Program() {
				const comments = sourceCode.getAllComments();

				for (const [index, comment] of comments.entries()) {
					const text = commentText(sourceCode, comment);
					if (!lineDirective.test(text) || reason.test(text)) continue;

					// A comment right before the directive, with nothing but whitespace between them, can hold the reason.
					const previous = comments[index - 1];
					const explained =
						previous !== undefined &&
						sourceCode.text.slice(previous.range[1], comment.range[0]).trim() === "" &&
						!anyDirective.test(commentText(sourceCode, previous));
					if (!explained) context.report({ node: comment, messageId: name });
				}
			},
		};
	},
});
