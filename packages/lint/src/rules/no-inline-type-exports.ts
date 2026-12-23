import type { ESTree } from "@oxlint/plugins";

import { createRule } from "../utilities/rule.ts";

const name = "no-inline-type-exports";

export const noInlineTypeExports = createRule({
	name,
	description:
		"Export types with `export type { Name }`, not with an inline `type` modifier inside the braces of a value export.",
	message: "Move this type into an `export type` statement",
	note: 'Export types with their own statement and keep values in a plain export: `export { type Something, anotherThing } from "./module";` becomes `export type { Something } from "./module";` and `export { anotherThing } from "./module";`. When every name in the braces is a type, write `export type { ... }` instead of marking each name.',
	create(context) {
		return {
			ExportSpecifier(node: ESTree.ExportSpecifier) {
				if (node.exportKind === "type") context.report({ node, messageId: name });
			},
		};
	},
});
