import type { ESTree } from "@oxlint/plugins";

import { createRule } from "../utilities/rule.ts";

const name = "require-blank-line-between-top-level-declarations";

const declarationTypes = new Set([
	"FunctionDeclaration",
	"TSDeclareFunction",
	"ClassDeclaration",
	"VariableDeclaration",
	"ExportNamedDeclaration",
	"ExportDefaultDeclaration",
	"ExportAllDeclaration",
	"TSExportAssignment",
	"TSInterfaceDeclaration",
	"TSTypeAliasDeclaration",
	"TSEnumDeclaration",
	"ExpressionStatement",
	"TSModuleDeclaration",
	"TSGlobalDeclaration",
]);

export const requireBlankLineBetweenTopLevelDeclarations = createRule({
	name,
	description:
		"Separate multi-line top-level declarations with a blank line. Single-line declarations and imports can stay grouped.",
	message: "Leave a blank line after this multi-line declaration",
	note: "Separate a multi-line top-level declaration from the next one with a blank line. Groups of single-line declarations and imports can stay together.",
	create(context) {
		const sourceCode = context.sourceCode;

		return {
			Program(program: ESTree.Program) {
				for (const declaration of program.body) {
					// The declaration ends with a closing line at column 0, such as `}`, `};` or `});`, and the next line starts
					// another declaration.
					if (!declarationTypes.has(declaration.type) || !/\n[)\]}]+;?$/.test(sourceCode.getText(declaration)))
						continue;

					if (/^\r?\n[A-Za-z_$@]/.test(sourceCode.text.slice(declaration.range[1])))
						context.report({ node: declaration, messageId: name });
				}
			},
		};
	},
});
