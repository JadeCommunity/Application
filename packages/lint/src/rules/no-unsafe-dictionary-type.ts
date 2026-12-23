import type { ESTree } from "@oxlint/plugins";

import { createRule } from "../utilities/rule.ts";

const name = "no-unsafe-dictionary-type";

const unsafeRecord = /^Record<[^,]+,\s*(unknown|any|object|\{\s*\})\s*>$/;
const unsafeValue = /^(unknown|any|object|\{\s*\})$/;

/** Whether `node` is inside the constraint of a type parameter, as in `T extends Record<string, unknown>`. */
function inConstraint(node: ESTree.Node): boolean {
	const parent = node.parent;
	if (parent === null) return false;

	if (parent.type === "TSTypeParameter" && parent.constraint === node) return true;

	return inConstraint(parent);
}

export const noUnsafeDictionaryType = createRule({
	name,
	description:
		"Give dictionary values a concrete type. Generic constraints such as `T extends Record<string, unknown>` are allowed.",
	message: "Give dictionary values a concrete type instead of unknown, any, object or {}",
	note: "Generic constraints such as `T extends Record<string, unknown>` are allowed.",
	create(context) {
		const sourceCode = context.sourceCode;

		return {
			TSTypeReference(node: ESTree.TSTypeReference) {
				if (unsafeRecord.test(sourceCode.getText(node)) && !inConstraint(node))
					context.report({ node, messageId: name });
			},
			TSIndexSignature(node: ESTree.TSIndexSignature) {
				const value = sourceCode.getText(node.typeAnnotation.typeAnnotation);
				if (unsafeValue.test(value) && !inConstraint(node)) context.report({ node, messageId: name });
			},
		};
	},
});
