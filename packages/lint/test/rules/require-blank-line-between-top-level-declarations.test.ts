import { requireBlankLineBetweenTopLevelDeclarations } from "../../src/rules/require-blank-line-between-top-level-declarations.ts";
import { tester } from "../utilities/tester.ts";

tester.run("require-blank-line-between-top-level-declarations", requireBlankLineBetweenTopLevelDeclarations, {
	valid: [
		`import { a } from "a";
import {
	b,
	c,
} from "b";
import { d } from "d";

const first = 1;
const second = 2;

export function run() {
	return first;
}`,
	],
	invalid: [
		{
			code: `export function run() {
	return 1;
}
export function stop() {}`,
			errors: [{ messageId: "require-blank-line-between-top-level-declarations" }],
		},
		{
			code: `registerTheme({
	name: "dark",
});
registerLayout({
	name: "default",
});`,
			errors: [{ messageId: "require-blank-line-between-top-level-declarations" }],
		},
	],
});
