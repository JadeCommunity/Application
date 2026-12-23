import type { ESTree } from "@oxlint/plugins";

import { createRule } from "../utilities/rule.ts";

const name = "prefer-type-alias";

/** Whether `node` is inside `declare module`, `declare global` or another ambient declaration. */
function isAmbient(node: ESTree.Node | null): boolean {
	if (node === null) return false;

	if ("declare" in node && node.declare === true) return true;

	return isAmbient(node.parent);
}

export const preferTypeAlias = createRule({
	name,
	description:
		"Declare object types with `type`. `interface` is allowed only inside `declare module` and `declare global`.",
	message: "Declare {{name}} with type instead of interface",
	note: "Write a `type` alias. Interfaces are allowed only inside `declare module` and `declare global`, where declaration merging needs them to augment existing types.",
	create(context) {
		return {
			TSInterfaceDeclaration(node: ESTree.TSInterfaceDeclaration) {
				if (!isAmbient(node)) context.report({ node, messageId: name, data: { name: node.id.name } });
			},
		};
	},
});
