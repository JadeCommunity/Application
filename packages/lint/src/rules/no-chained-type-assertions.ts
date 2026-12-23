import type { ESTree } from "@oxlint/plugins";

import { createRule } from "../utilities/rule.ts";

const name = "no-chained-type-assertions";

const constAssertion = /as\s+const$/;

export const noChainedTypeAssertions = createRule({
	name,
	description: "Do not chain type assertions such as `x as unknown as User`.",
	message: "Do not chain type assertions",
	note: "The compiler trusts `x as unknown as User` without checking the value. Parse the value at the boundary, or fix the type at its source.",
	create(context) {
		const sourceCode = context.sourceCode;

		return {
			TSAsExpression(node: ESTree.TSAsExpression) {
				if (node.expression.type !== "TSAsExpression") return;

				const outer = sourceCode.getText(node);
				const inner = sourceCode.getText(node.expression);
				if (!constAssertion.test(outer) || !constAssertion.test(inner)) context.report({ node, messageId: name });
			},
		};
	},
});
