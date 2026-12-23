import type { ParameterOwner } from "./syntax.ts";
import type { ESTree, Visitor } from "@oxlint/plugins";

import { parameterOwnerTypes } from "./syntax.ts";

/** An identifier, in any of the roles the AST types tell apart. */
type Identifier = Extract<ESTree.Node, { type: "Identifier" }>;

/** The nodes oxlint visits as `Property`: object literal members and destructuring patterns' members. */
type PropertyNode =
	| ESTree.ObjectProperty
	| ESTree.ObjectMethodProperty
	| ESTree.BindingProperty
	| ESTree.AssignmentTargetProperty;

type CheckName = (identifier: Identifier) => void;

/**
 * Calls `check` with every name slopblock's naming rules read: variables, destructured values, parameters, catch
 * bindings, loop targets, functions, enums, methods, class fields, classes, interfaces and type aliases.
 */
export function visitDeclaredNames(check: CheckName): Visitor {
	function checkIdentifier(node: ESTree.Node | null | undefined) {
		if (node?.type === "Identifier") check(node);
	}

	function checkKey(
		node: ESTree.MethodDefinition | ESTree.PropertyDefinition | ESTree.AccessorProperty | PropertyNode,
	) {
		if (!node.computed) checkIdentifier(node.key);
	}

	function checkParameters(node: ParameterOwner) {
		for (const parameter of node.params) {
			const pattern = parameter.type === "TSParameterProperty" ? parameter.parameter : parameter;
			checkIdentifier(pattern.type === "AssignmentPattern" ? pattern.left : pattern);
		}
	}

	const visitor: Visitor = {
		VariableDeclarator: (node: ESTree.VariableDeclarator) => checkIdentifier(node.id),
		ArrayPattern(node: ESTree.ArrayPattern) {
			for (const element of node.elements) checkIdentifier(element);
		},
		Property(node: PropertyNode) {
			if (node.parent.type === "ObjectPattern" && !node.shorthand) checkIdentifier(node.value);

			if (node.parent.type === "ObjectExpression" && (node.method || node.kind !== "init")) checkKey(node);
		},
		CatchClause: (node: ESTree.CatchClause) => checkIdentifier(node.param),
		ForInStatement: (node: ESTree.ForInStatement) => checkIdentifier(node.left),
		ForOfStatement: (node: ESTree.ForOfStatement) => checkIdentifier(node.left),
		FunctionDeclaration: (node: ESTree.Function) => checkIdentifier(node.id),
		TSEnumDeclaration: (node: ESTree.TSEnumDeclaration) => checkIdentifier(node.id),
		MethodDefinition(node: ESTree.MethodDefinition) {
			if (node.value.type !== "TSEmptyBodyFunctionExpression") checkKey(node);
		},
		PropertyDefinition: checkKey,
		TSAbstractPropertyDefinition: checkKey,
		AccessorProperty: checkKey,
		ClassDeclaration: (node: ESTree.Class) => checkIdentifier(node.id),
		TSInterfaceDeclaration: (node: ESTree.TSInterfaceDeclaration) => checkIdentifier(node.id),
		TSTypeAliasDeclaration: (node: ESTree.TSTypeAliasDeclaration) => checkIdentifier(node.id),
	};

	for (const type of parameterOwnerTypes) {
		const visitName = visitor[type];

		visitor[type] = (node: ParameterOwner) => {
			visitName?.(node);
			checkParameters(node);
		};
	}

	return visitor;
}
