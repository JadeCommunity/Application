import type { ESTree } from "@oxlint/plugins";

import { createRule } from "../utilities/rule.ts";

const name = "no-else";

export const noElse = createRule({
	name,
	description: "Avoid `else` and `else if`. Return, continue or break early, or use `switch`.",
	message: "Replace this else with an early exit",
	note: "Return, continue or break early, or use `switch` or a ternary.",
	create(context) {
		return {
			IfStatement(node: ESTree.IfStatement) {
				if (node.alternate === null) return;

				const keyword = context.sourceCode.getTokenBefore(node.alternate);
				if (keyword === null) return;

				context.report({ node: { range: [keyword.range[0], node.alternate.range[1]] }, messageId: name });
			},
		};
	},
});
