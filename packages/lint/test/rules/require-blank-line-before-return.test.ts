import { requireBlankLineBeforeReturn } from "../../src/rules/require-blank-line-before-return.ts";
import { tester } from "../utilities/tester.ts";

tester.run("require-blank-line-before-return", requireBlankLineBeforeReturn, {
	valid: [
		`function build() {
	const host = getHost();

	return { host };
}`,
		`function run(ready: boolean) {
	if (ready) {
		prepare();
		return true;
	}

	return false;
}`,
	],
	invalid: [
		{
			code: `function build() {
	const host = getHost();
	return { host };
}`,
			errors: [{ messageId: "require-blank-line-before-return" }],
		},
	],
});
