import { noFileLevelLintSuppression } from "../../src/rules/no-file-level-lint-suppression.ts";
import { tester } from "../utilities/tester.ts";

tester.run("no-file-level-lint-suppression", noFileLevelLintSuppression, {
	valid: [
		`// eslint-disable-next-line no-console -- startup banner
console.warn("ready");`,
		`// oxlint-disable-next-line no-console -- startup banner
console.warn("ready");`,
	],
	invalid: [
		{
			code: `/* oxlint-disable */
const a = 1;`,
			errors: [{ messageId: "no-file-level-lint-suppression" }],
		},
		{
			code: `// oxlint-disable no-console
console.warn("ready");`,
			errors: [{ messageId: "no-file-level-lint-suppression" }],
		},
		{
			code: `/* eslint-disable */
const a = 1;`,
			errors: [{ messageId: "no-file-level-lint-suppression" }],
		},
		{
			code: `// @ts-nocheck
const a = 1;`,
			errors: [{ messageId: "no-file-level-lint-suppression" }],
		},
	],
});
