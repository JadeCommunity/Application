import type { FunctionNode } from "../utilities/syntax.ts";
import type { ESTree } from "@oxlint/plugins";

import { createRule } from "../utilities/rule.ts";
import { isFunction } from "../utilities/syntax.ts";

const name = "no-reduce-accumulator-copy";

/** Methods that return a copy of the array they are called on, and whether they take arguments. */
const copyingMethods = new Map([
	["concat", true],
	["slice", false],
	["toSorted", true],
	["toReversed", false],
	["toSpliced", true],
	["with", true],
]);

function isMember(node: ESTree.Node, object: string, property: string) {
	return (
		node.type === "MemberExpression" &&
		!node.computed &&
		node.object.type === "Identifier" &&
		node.object.name === object &&
		node.property.name === property
	);
}

/** The name of the array or object `call` copies, if it is one of slopblock's copies. */
function copiedName(call: ESTree.CallExpression) {
	const callee = call.callee;
	const [first, second] = call.arguments;

	if (isMember(callee, "Object", "assign") && first?.type === "ObjectExpression" && first.properties.length === 0)
		return second?.type === "Identifier" ? second.name : undefined;

	if (isMember(callee, "Array", "from") && call.arguments.length === 1)
		return first?.type === "Identifier" ? first.name : undefined;

	if (callee.type !== "MemberExpression" || callee.computed || callee.object.type !== "Identifier") return undefined;

	const takesArguments = copyingMethods.get(callee.property.name);
	if (takesArguments === undefined || (!takesArguments && call.arguments.length > 0)) return undefined;

	return callee.object.name;
}

/** The closest function around `node`. */
function enclosingFunction(node: ESTree.Node): FunctionNode | null {
	if (node.parent === null || isFunction(node.parent)) return node.parent;

	return enclosingFunction(node.parent);
}

export const noReduceAccumulatorCopy = createRule({
	name,
	description:
		"Do not copy a growing reducer accumulator with `concat`, `slice` or another copying call. oxc/no-accumulating-spread reports the spreads.",
	message: "This reducer copies its accumulator on every iteration",
	note: "Copying a growing accumulator makes the reduction take quadratic time. Mutate the accumulator the reducer owns (`accumulator.push(item)`, `Object.assign(accumulator, item)`) and return it.",
	create(context) {
		const sourceCode = context.sourceCode;

		return {
			CallExpression(node: ESTree.CallExpression) {
				const copied = copiedName(node);
				const reducer = copied === undefined ? null : enclosingFunction(node);
				if (reducer === null || reducer.type === "FunctionDeclaration") return;

				const [accumulator] = reducer.params;
				const call = reducer.parent;
				if (accumulator?.type !== "Identifier" || accumulator.name !== copied || call.type !== "CallExpression") return;

				if (call.arguments.includes(reducer) && /\.reduce(Right)?$/.test(sourceCode.getText(call.callee)))
					context.report({ node, messageId: name });
			},
		};
	},
});
