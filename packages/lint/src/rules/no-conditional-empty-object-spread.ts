import type { ESTree } from "@oxlint/plugins";

import { createRule } from "../utilities/rule.ts";

const name = "no-conditional-empty-object-spread";

export const noConditionalEmptyObjectSpread = createRule({
	name,
	description: "Do not spread a conditional object with an empty branch, such as `...(condition ? { value } : {})`.",
	message: "Do not spread a conditional object with an empty branch",
	note: "Omitting a key and setting it to `undefined` behave differently, so there is no automatic fix. Build the object step by step, or pass the value and let the callee handle `undefined`.",
	create(context) {
		const sourceCode = context.sourceCode;

		return {
			SpreadElement(node: ESTree.SpreadElement) {
				const conditional = node.argument;
				if (conditional.type !== "ConditionalExpression") return;

				const branches = [conditional.test, conditional.consequent, conditional.alternate];
				const empty = branches.some(
					(branch) => branch.type === "ObjectExpression" && /^\{\s*\}$/.test(sourceCode.getText(branch)),
				);

				if (empty) context.report({ node, messageId: name });
			},
		};
	},
});
