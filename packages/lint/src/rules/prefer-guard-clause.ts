import type { ESTree } from "@oxlint/plugins";

import { createRule } from "../utilities/rule.ts";
import { isFunctionBody } from "../utilities/syntax.ts";
import { reportWrappingIf } from "../utilities/wrapping-if.ts";

const name = "prefer-guard-clause";

export const preferGuardClause = createRule({
	name,
	description: "When a function body is a single `if`, invert the condition and return early.",
	message: "The whole function body sits inside one if",
	note: "Invert the condition and return early, then write the rest of the body one level up.",
	create(context) {
		return {
			BlockStatement(block: ESTree.BlockStatement) {
				if (isFunctionBody(block)) reportWrappingIf(context, block, name);
			},
		};
	},
});
