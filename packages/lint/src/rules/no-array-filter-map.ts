import type { ESTree } from "@oxlint/plugins";

import { createRule } from "../utilities/rule.ts";

const name = "no-array-filter-map";

/** Iterator receivers, where `filter` and `map` are lazy. */
const iteratorReceiver = /(\.(values|keys|entries)\(\)|^Iterator\.from\(.*\))$/;

/** The receiver of `receiver.method(...)`, when `node` is such a call. */
function methodReceiver(node: ESTree.Node, method: string) {
	if (node.type !== "CallExpression" || node.optional) return undefined;

	const callee = node.callee;
	if (callee.type !== "MemberExpression" || callee.computed || callee.optional) return undefined;

	return callee.property.name === method ? callee.object : undefined;
}

export const noArrayFilterMap = createRule({
	name,
	description:
		"Avoid `.filter().map()` and `.map().filter()` on arrays. Without type information, objects with similar methods also match.",
	message: "filter and map in sequence build an intermediate array",
	note: "Use iterator helpers (`array.values().filter(...).map(...).toArray()`), a single `flatMap`, or a loop that pushes into one array. The rule does not check types, so it also reports objects with similar methods.",
	create(context) {
		const sourceCode = context.sourceCode;

		return {
			CallExpression(node: ESTree.CallExpression) {
				for (const [outer, inner] of [
					["map", "filter"],
					["filter", "map"],
				] as const) {
					const first = methodReceiver(node, outer);
					const receiver = first && methodReceiver(first, inner);

					if (receiver && !iteratorReceiver.test(sourceCode.getText(receiver)))
						context.report({ node, messageId: name });
				}
			},
		};
	},
});
