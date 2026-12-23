import type { ESTree } from "@oxlint/plugins";

import { createRule } from "../utilities/rule.ts";

const name = "no-runtime-typeof";

const equalityOperators = new Set(["===", "!==", "==", "!="]);

function isTypeof(node: ESTree.Node) {
	return node.type === "UnaryExpression" && node.operator === "typeof";
}

function isUndefinedString(node: ESTree.Node) {
	return node.type === "Literal" && /^.undefined.$/.test(node.raw ?? "");
}

export const noRuntimeTypeof = createRule({
	name,
	description: 'Avoid `typeof` narrowing, except comparisons with `"undefined"`.',
	message: "Parse the value at the boundary instead of narrowing it with typeof",
	note: 'Comparing with `"undefined"` is allowed, since it checks that a binding exists.',
	create(context) {
		const sourceCode = context.sourceCode;

		return {
			BinaryExpression(node: ESTree.BinaryExpression) {
				if (!equalityOperators.has(node.operator) || !(isTypeof(node.left) || isTypeof(node.right))) return;

				if (!isUndefinedString(node.left) && !isUndefinedString(node.right)) context.report({ node, messageId: name });
			},
			SwitchStatement(node: ESTree.SwitchStatement) {
				if (/^typeof\b/.test(sourceCode.getText(node.discriminant))) context.report({ node, messageId: name });
			},
		};
	},
});
