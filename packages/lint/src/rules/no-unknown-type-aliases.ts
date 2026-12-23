import type { ESTree } from "@oxlint/plugins";

import { createRule } from "../utilities/rule.ts";

const name = "no-unknown-type-aliases";

export const noUnknownTypeAliases = createRule({
	name,
	description: "Do not alias `unknown`.",
	message: "Do not alias unknown",
	note: "An alias for `unknown` hides that the value is unchecked. Parse the value and name the parsed type.",
	create(context) {
		return {
			TSTypeAliasDeclaration(node: ESTree.TSTypeAliasDeclaration) {
				if (node.typeAnnotation.type === "TSUnknownKeyword") context.report({ node, messageId: name });
			},
		};
	},
});
