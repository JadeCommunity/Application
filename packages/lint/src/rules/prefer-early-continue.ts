import type { ESTree } from "@oxlint/plugins";

import { createRule } from "../utilities/rule.ts";
import { isLoopBody } from "../utilities/syntax.ts";
import { reportWrappingIf } from "../utilities/wrapping-if.ts";

const name = "prefer-early-continue";

export const preferEarlyContinue = createRule({
	name,
	description: "When a loop body is a single `if`, invert the condition and `continue` early.",
	message: "The whole loop body sits inside one if",
	note: "Invert the condition and `continue`, then write the rest of the body one level up.",
	create(context) {
		return {
			BlockStatement(block: ESTree.BlockStatement) {
				if (isLoopBody(block)) reportWrappingIf(context, block, name);
			},
		};
	},
});
