import type { ChildNode, FunctionNode } from "../utilities/syntax.ts";
import type { ESTree } from "@oxlint/plugins";

import { createRule } from "../utilities/rule.ts";
import { isFunction, isParameter, parameterOwner } from "../utilities/syntax.ts";

const name = "no-inline-properties-type";

/** Types that pass an object type literal through to the parameter: `A & {}`, `A | {}`, `({})`. */
const wrappingTypes = new Set(["TSIntersectionType", "TSUnionType", "TSParenthesizedType"]);

/** Whether `node` is one of the `wrappingTypes`. */
function isWrappingType(
	node: ESTree.Node,
): node is ESTree.TSIntersectionType | ESTree.TSUnionType | ESTree.TSParenthesizedType {
	return wrappingTypes.has(node.type);
}

/** The function whose parameter is annotated with `type`, directly or through intersections, unions and type arguments. */
function annotatedFunction(type: ChildNode): ESTree.Node | undefined {
	const parent = type.parent;
	if (isWrappingType(parent)) return annotatedFunction(parent);

	if (parent.type === "TSTypeParameterInstantiation" && parent.parent.type === "TSTypeReference")
		return annotatedFunction(parent.parent);

	if (parent.type !== "TSTypeAnnotation" || !isParameter(parent.parent)) return undefined;

	return parameterOwner(parent.parent);
}

/** The component name of a function: its own name, or the name of the variable it is assigned to, when upper-case. */
function componentName(node: FunctionNode) {
	const ownName = node.type === "FunctionDeclaration" || node.type === "FunctionExpression" ? node.id?.name : undefined;
	const assignedName =
		node.type !== "FunctionDeclaration" &&
		node.parent.type === "VariableDeclarator" &&
		node.parent.id.type === "Identifier"
			? node.parent.id.name
			: undefined;
	const candidate = ownName ?? assignedName;

	return candidate !== undefined && /^[A-Z]/.test(candidate) ? candidate : undefined;
}

export const noInlinePropertiesType = createRule({
	name,
	description: "Declare component properties as a named type. Do not write an object type literal in the parameter.",
	message: "Move the inline properties type of {{name}} into a named type",
	note: "Declare the object type with `type` next to the component and annotate the parameter with it: `type TextLinkProperties = { href: string }` and `function TextLink(properties: TextLinkProperties)`. This applies to destructured parameters and to object literals inside intersections, unions and type arguments, as in `Base & { extra: string }`; move the whole type into the alias. Generic components declare a generic alias, as in `type ListProperties<T> = { items: T[] }`. The rule checks functions with an upper-case name that contain JSX. It skips overload signatures and arrow functions passed to a call, such as `memo((properties) => ...)`.",
	create(context) {
		const functionsWithJSX = new Set<ESTree.Node>();
		const candidates: Array<{ type: ESTree.TSTypeLiteral; owner: ESTree.Node; name: string }> = [];

		function markFunctions(node: ESTree.Node) {
			for (let ancestor = node.parent; ancestor !== null; ancestor = ancestor.parent)
				if (isFunction(ancestor)) functionsWithJSX.add(ancestor);
		}

		return {
			JSXElement: markFunctions,
			JSXFragment: markFunctions,
			TSTypeLiteral: (node: ESTree.TSTypeLiteral) => {
				const owner = annotatedFunction(node);
				if (owner === undefined || !isFunction(owner)) return;

				const component = componentName(owner);
				if (component !== undefined) candidates.push({ type: node, owner, name: component });
			},
			"Program:exit": () => {
				for (const candidate of candidates)
					if (functionsWithJSX.has(candidate.owner))
						context.report({ node: candidate.type, messageId: name, data: { name: candidate.name } });
			},
		};
	},
});
