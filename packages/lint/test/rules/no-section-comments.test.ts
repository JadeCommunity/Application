import { noSectionComments } from "../../src/rules/no-section-comments.ts";
import { tester } from "../utilities/tester.ts";

tester.run("no-section-comments", noSectionComments, {
	valid: [
		`/**
 * Builds the settings.
 */
function build() {}`,
	],
	invalid: [
		{
			code: `// ======== Types ========
type A = string;`,
			errors: [{ messageId: "no-section-comments" }],
		},
		{
			code: `/* ---------- */
const a = 1;`,
			errors: [{ messageId: "no-section-comments" }],
		},
	],
});
