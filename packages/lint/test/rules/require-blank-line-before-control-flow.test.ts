import { requireBlankLineBeforeControlFlow } from "../../src/rules/require-blank-line-before-control-flow.ts";
import { tester } from "../utilities/tester.ts";

tester.run("require-blank-line-before-control-flow", requireBlankLineBeforeControlFlow, {
	valid: [
		`function parse(output: string) {
	const parsed: unknown = JSON.parse(output);

	if (!Array.isArray(parsed))
		throw new Error("Unexpected output");

	return parsed;
}`,
	],
	invalid: [
		{
			code: `function parse(output: string) {
	const parsed: unknown = JSON.parse(output);
	if (!Array.isArray(parsed))
		throw new Error("Unexpected output");

	return parsed;
}`,
			errors: [{ messageId: "require-blank-line-before-control-flow" }],
		},
		{
			code: `function run(items: Item[]) {
	const total = items.length;
	for (const item of items) {
		process(item, total);
	}
}`,
			errors: [{ messageId: "require-blank-line-before-control-flow" }],
		},
	],
});
