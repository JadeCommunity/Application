import { createRule } from "../utilities/rule.ts";
import { commentText } from "../utilities/syntax.ts";

const name = "no-section-comments";

const separator = /^(\/\/+|\/\*+)\s*([-=─━═*#~_+]{3,}|.*[-=─━═*#~_+]{3,}\s*(\*\/)?$|#?(end)?region\b|MARK:)/;

export const noSectionComments = createRule({
	name,
	description: "Remove separator comments such as `// ─── Section ───` or `// #region`.",
	message: "Remove this section separator comment",
	note: "If a file needs sections, split it into functions or modules.",
	create(context) {
		const sourceCode = context.sourceCode;

		return {
			Program() {
				for (const comment of sourceCode.getAllComments())
					if (separator.test(commentText(sourceCode, comment))) context.report({ node: comment, messageId: name });
			},
		};
	},
});
