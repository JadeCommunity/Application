import type { ESTree } from "@oxlint/plugins";

import { createRule } from "../utilities/rule.ts";

const name = "no-unknown-returns";

const unknownReturn = /^(unknown|Promise<\s*unknown\s*>|PromiseLike<\s*unknown\s*>)$/;

export const noUnknownReturns = createRule({
	name,
	description: "Declare a concrete return type, not `unknown` or `Promise<unknown>`.",
	message: "Do not declare unknown as a return type",
	note: "Declare the actual return type. Parse values from outside the program before returning them.",
	create(context) {
		const sourceCode = context.sourceCode;

		function check(node: ESTree.Function | ESTree.ArrowFunctionExpression | ESTree.TSMethodSignature) {
			const returnType = node.returnType;

			if (returnType && unknownReturn.test(sourceCode.getText(returnType.typeAnnotation)))
				context.report({ node: returnType, messageId: name });
		}

		return {
			FunctionDeclaration: check,
			FunctionExpression: check,
			ArrowFunctionExpression: check,
			TSDeclareFunction: check,
			TSEmptyBodyFunctionExpression: check,
			TSMethodSignature: check,
		};
	},
});
