import { noCommentedOutCode } from "../../src/rules/no-commented-out-code.ts";
import { tester } from "../utilities/tester.ts";

tester.run("no-commented-out-code", noCommentedOutCode, {
	valid: [
		`// Keep the newest page information
const a = 1;`,
		`// eslint-disable-next-line no-console -- startup banner
console.warn("ready");`,
	],
	invalid: [
		{
			code: `// const value = compute();
const a = 1;`,
			errors: [{ messageId: "no-commented-out-code" }],
		},
		{
			code: `// render(width);
const a = 1;`,
			errors: [{ messageId: "no-commented-out-code" }],
		},
	],
});
