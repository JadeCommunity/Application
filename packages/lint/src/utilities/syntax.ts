import type { Comment, ESTree, SourceCode } from "@oxlint/plugins";

/** Every node but the program, so its `parent` is never `null`. */
export type ChildNode = Exclude<ESTree.Node, ESTree.Program>;

/** The functions `isFunction` accepts; `ESTree.Function` also types TypeScript's bodiless functions. */
export type FunctionNode = ESTree.Function | ESTree.ArrowFunctionExpression;

/** A loop, the owner of slopblock's `typescript-loop-body`. */
type LoopNode =
	| ESTree.ForStatement
	| ESTree.ForInStatement
	| ESTree.ForOfStatement
	| ESTree.WhileStatement
	| ESTree.DoWhileStatement;

/** A node with a list of parameters. */
export type ParameterOwner =
	| FunctionNode
	| ESTree.TSFunctionType
	| ESTree.TSConstructorType
	| ESTree.TSMethodSignature
	| ESTree.TSCallSignatureDeclaration
	| ESTree.TSConstructSignatureDeclaration;

/** The owners of slopblock's `typescript-loop-body`. */
const loopTypes = new Set(["ForStatement", "ForInStatement", "ForOfStatement", "WhileStatement", "DoWhileStatement"]);

/** The statements that hold others and decide whether or how often these run. */
export const controlFlowTypes = new Set([...loopTypes, "IfStatement", "SwitchStatement", "TryStatement"]);

/** The statements of slopblock's `typescript-statement` utility. */
const statementTypes = new Set([
	...controlFlowTypes,
	"ExpressionStatement",
	"VariableDeclaration",
	"ReturnStatement",
	"ThrowStatement",
	"BreakStatement",
	"ContinueStatement",
]);

/** Functions with a body, the owners of slopblock's `typescript-function-body`. */
const functionTypes = new Set(["FunctionDeclaration", "FunctionExpression", "ArrowFunctionExpression"]);

/** Every node with a list of parameters, including signatures and function types. */
export const parameterOwnerTypes = new Set([
	...functionTypes,
	"TSDeclareFunction",
	"TSEmptyBodyFunctionExpression",
	"TSFunctionType",
	"TSConstructorType",
	"TSMethodSignature",
	"TSCallSignatureDeclaration",
	"TSConstructSignatureDeclaration",
]);

export function isStatement(node: ESTree.Node | undefined): node is ESTree.Node {
	return node !== undefined && statementTypes.has(node.type);
}

export function isFunction(node: ESTree.Node): node is FunctionNode {
	return functionTypes.has(node.type);
}

function isLoop(node: ESTree.Node): node is LoopNode {
	return loopTypes.has(node.type);
}

export function isParameterOwner(node: ESTree.Node): node is ParameterOwner {
	return parameterOwnerTypes.has(node.type);
}

/** Whether `node` is in the parameter list of `owner` itself, not behind a default value or a parameter property. */
export function hasParameter(owner: ParameterOwner, node: ESTree.Node) {
	const parameters: readonly ESTree.Node[] = owner.params;

	return parameters.includes(node);
}

export function isFunctionBody(block: ESTree.BlockStatement) {
	return isFunction(block.parent) && block.parent.body === block;
}

export function isLoopBody(block: ESTree.BlockStatement) {
	return isLoop(block.parent) && block.parent.body === block;
}

/** Whether `node` is a parameter: a pattern in a parameter list, behind a default value or a parameter property. */
export function isParameter(node: ESTree.Node): node is ChildNode {
	const parent = node.parent;
	if (parent === null) return false;

	if (parent.type === "TSParameterProperty") return true;

	if (parent.type === "AssignmentPattern" && parent.left === node) return isParameter(parent);

	return isParameterOwner(parent) && hasParameter(parent, node);
}

/** The function or signature whose parameter list holds `parameter`. */
export function parameterOwner(parameter: ChildNode): ESTree.Node {
	const parent = parameter.parent;
	if (parent.type === "TSParameterProperty" || parent.type === "AssignmentPattern") return parameterOwner(parent);

	return parent;
}

/** The parameter whose type annotation is `type`, directly or as a member of a union, as slopblock's `typescript-parameter-type`. */
export function annotatedParameter(type: ChildNode): ESTree.Node | undefined {
	if (type.parent.type === "TSUnionType") return annotatedParameter(type.parent);

	if (type.parent.type !== "TSTypeAnnotation") return undefined;

	const pattern = type.parent.parent;

	return isParameter(pattern) ? pattern : undefined;
}

/** The comments that sit directly inside `block`, between its statements rather than inside one of them. */
export function directComments(sourceCode: SourceCode, block: ESTree.BlockStatement | ESTree.Program): Comment[] {
	const [blockStart, blockEnd] = block.range;

	return sourceCode
		.getAllComments()
		.filter(
			(comment) =>
				comment.range[0] >= blockStart &&
				comment.range[1] <= blockEnd &&
				!block.body.some(
					(statement) => comment.range[0] >= statement.range[0] && comment.range[1] <= statement.range[1],
				),
		);
}

/** How many named children tree-sitter sees in `block`: its statements and the comments between them. */
export function namedChildCount(sourceCode: SourceCode, block: ESTree.BlockStatement) {
	return block.body.length + directComments(sourceCode, block).length;
}

/** Whether only spaces and a single line break separate the end of one node from the start of the next. */
export function onNextLine(sourceCode: SourceCode, end: number, start: number) {
	return /^[ \t]*\r?\n[ \t]*$/.test(sourceCode.text.slice(end, start));
}

/** The source line that `node` starts on, from its first character. */
export function firstLineFrom(sourceCode: SourceCode, node: ESTree.Node) {
	return sourceCode.text.slice(node.range[0]).split("\n", 1)[0] ?? "";
}

/** The whole source text of a comment, delimiters included. */
export function commentText(sourceCode: SourceCode, comment: Comment) {
	return sourceCode.text.slice(comment.range[0], comment.range[1]);
}
