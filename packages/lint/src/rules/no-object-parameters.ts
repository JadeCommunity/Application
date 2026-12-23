import type { ESTree } from "@oxlint/plugins";

import { createRule } from "../utilities/rule.ts";
import { annotatedParameter } from "../utilities/syntax.ts";

const name = "no-object-parameters";

export const noObjectParameters = createRule({
	name,
	description: "Do not type a parameter as `object`.",
	message: "Do not type a parameter as object",
	note: "`object` accepts any non-primitive and says nothing about its fields. Use the real type, or parse the input first.",
	create(context) {
		return {
			TSObjectKeyword(node: ESTree.TSObjectKeyword) {
				if (annotatedParameter(node) !== undefined) context.report({ node, messageId: name });
			},
		};
	},
});
