import type { ESTree } from "@oxlint/plugins";

import { createRule } from "../utilities/rule.ts";

const name = "no-known-value-widening";

const wideType = /^(unknown|object|Record<\s*(string|number|symbol|PropertyKey)\s*,|\{\s*\[)/;

/** Whether TypeScript would infer more from `value` than the annotation keeps: a filled literal or a primitive literal. */
function isKnownValue(value: ESTree.Expression) {
	if (value.type === "ObjectExpression") return value.properties.some((property) => property.type === "Property");

	if (value.type === "ArrayExpression") return value.elements.some((element) => element !== null);

	if (value.type === "TemplateLiteral") return true;

	return value.type === "Literal" && value.raw !== null && value.raw !== "null" && !value.raw.startsWith("/");
}

export const noKnownValueWidening = createRule({
	name,
	description:
		"Do not annotate literals as `unknown`, `object` or `Record<string, T>`. Use `satisfies` to keep the inferred keys.",
	message: "This annotation discards the keys and values TypeScript already knows",
	note: "Drop the annotation, or use `satisfies Record<string, Handler>` to check the shape and keep the known keys. Empty objects used as accumulators and Record types with a finite key type are allowed.",
	create(context) {
		const sourceCode = context.sourceCode;

		return {
			VariableDeclarator(node: ESTree.VariableDeclarator) {
				const annotation = node.id.typeAnnotation;
				if (!annotation || node.init === null) return;

				if (wideType.test(sourceCode.getText(annotation.typeAnnotation)) && isKnownValue(node.init))
					context.report({ node, messageId: name });
			},
		};
	},
});
