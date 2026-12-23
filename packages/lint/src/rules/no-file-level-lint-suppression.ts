import { createRule } from "../utilities/rule.ts";
import { commentText } from "../utilities/syntax.ts";

const name = "no-file-level-lint-suppression";

/** slopblock's directives, plus `oxlint-disable`, which this repository's linter reads. */
const fileDirective = /(eslint|oxlint)-disable(\s|\*\/|$)|@ts-nocheck|biome-ignore-all/;

export const noFileLevelLintSuppression = createRule({
	name,
	description: "Keep suppressions local: no `/* eslint-disable */`, `/* oxlint-disable */` or `@ts-nocheck`.",
	message: "This comment silences checks for the whole file",
	note: "Use `oxlint-disable-next-line` or `@ts-expect-error` on the line that needs it, with a reason.",
	create(context) {
		const sourceCode = context.sourceCode;

		return {
			Program() {
				for (const comment of sourceCode.getAllComments())
					if (fileDirective.test(commentText(sourceCode, comment))) context.report({ node: comment, messageId: name });
			},
		};
	},
});
