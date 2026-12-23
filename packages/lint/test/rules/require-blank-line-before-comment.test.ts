import { requireBlankLineBeforeComment } from "../../src/rules/require-blank-line-before-comment.ts";
import { tester } from "../utilities/tester.ts";

tester.run("require-blank-line-before-comment", requireBlankLineBeforeComment, {
	valid: [
		`function run() {
	// Load the user first
	const user = load();

	// Keep the newest page
	save(user);
}`,
	],
	invalid: [
		{
			code: `function run() {
	const user = load();
	// Keep the newest page
	save(user);
}`,
			errors: [{ messageId: "require-blank-line-before-comment" }],
		},
	],
});
