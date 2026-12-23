import type { ParameterOwner } from "../utilities/syntax.ts";
import type { ESTree } from "@oxlint/plugins";

import { createRule } from "../utilities/rule.ts";
import { annotatedParameter, hasParameter, isParameter, isParameterOwner } from "../utilities/syntax.ts";

const name = "no-unknown-parameters";

/** Whether `owner` returns a type predicate with a type, such as `value is User` or `asserts value is User`. */
function hasTypePredicate(owner: ParameterOwner) {
	const predicate = owner.returnType?.typeAnnotation;

	return predicate?.type === "TSTypePredicate" && predicate.typeAnnotation !== null;
}

/** Whether `node` sits in a parameter named `cause` or in the parameters of a function with a type predicate. */
function isAllowed(node: ESTree.Node | null, child: ESTree.Node): boolean {
	if (node === null) return false;

	if (isParameter(node) && node.type === "Identifier" && node.name === "cause") return true;

	if (isParameterOwner(node) && hasParameter(node, child) && hasTypePredicate(node)) return true;

	return isAllowed(node.parent, node);
}

export const noUnknownParameters = createRule({
	name,
	description:
		"Use concrete parameter types, not `unknown`. Parameters named `cause` and those of type predicates are allowed.",
	message: "Do not accept unknown as a parameter type",
	note: "Parse the input where it enters the program and pass the parsed type along. A parameter can be `unknown` if it is named `cause` or belongs to an assertion function or a function with a type predicate (`value is User`).",
	create(context) {
		return {
			TSUnknownKeyword(node: ESTree.TSUnknownKeyword) {
				const parameter = annotatedParameter(node);
				if (parameter !== undefined && !isAllowed(parameter, node)) context.report({ node, messageId: name });
			},
		};
	},
});
