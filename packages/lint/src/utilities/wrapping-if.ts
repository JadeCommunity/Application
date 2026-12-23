import type { Context, ESTree } from "@oxlint/plugins";

import { namedChildCount } from "./syntax.ts";

/**
 * Reports the `if` that is the only child of `block` when it has no `else` and its own block holds two or more
 * children, the shape `prefer-guard-clause` and `prefer-early-continue` look for.
 */
export function reportWrappingIf(context: Context, block: ESTree.BlockStatement, messageIdentifier: string) {
	const sourceCode = context.sourceCode;
	const statement = block.body[0];
	if (namedChildCount(sourceCode, block) !== 1 || statement?.type !== "IfStatement") return;

	if (statement.alternate !== null || statement.consequent.type !== "BlockStatement") return;

	if (namedChildCount(sourceCode, statement.consequent) < 2) return;

	context.report({ node: statement, messageId: messageIdentifier });
}
