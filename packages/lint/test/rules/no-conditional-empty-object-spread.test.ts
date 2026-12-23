import { noConditionalEmptyObjectSpread } from "../../src/rules/no-conditional-empty-object-spread.ts";
import { tester } from "../utilities/tester.ts";

tester.run("no-conditional-empty-object-spread", noConditionalEmptyObjectSpread, {
	valid: [`const options = { ...defaults, timeout };`, `const options = { ...(override ?? defaults) };`],
	invalid: [
		{
			code: `const options = {
	...(timeout !== undefined ? { timeout } : {}),
};`,
			errors: [{ messageId: "no-conditional-empty-object-spread" }],
		},
		{
			code: `const options = { ...(enabled ? {} : { disabled: true }) };`,
			errors: [{ messageId: "no-conditional-empty-object-spread" }],
		},
	],
});
