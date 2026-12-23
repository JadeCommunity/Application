import { noSingleStatementBraces } from "../../src/rules/no-single-statement-braces.ts";
import { tester } from "../utilities/tester.ts";

tester.run("no-single-statement-braces", noSingleStatementBraces, {
	valid: [
		// A block with only a comment has no statement to unwrap.
		`if (ready) {
	// Nothing to do yet.
}`,
		`if (channel !== "dev")
	return "views://mainview/index.html";`,
		`if (ready) {
	fn({
		value: 1,
	});
}`,
		`if (ready) {
	// The queue drains on the next tick
	flush();
}`,
		`if (ready) {
	prepare();
	flush();
}`,
		`if (ready) {
	if (queued)
		flush();
}`,
		`if (ready) {
	const value = load();
}`,
	],
	invalid: [
		{
			code: `if (ready) {
	flush();
}`,
			errors: [{ messageId: "no-single-statement-braces" }],
			output: `if (ready)
	flush();`,
		},
		{
			code: `if (ready) { return; }`,
			errors: [{ messageId: "no-single-statement-braces" }],
			output: `if (ready) return;`,
		},
		{
			code: `for (const item of items) {
	if (item.skip) {
		continue;
	}

	process(item);
}`,
			errors: [{ messageId: "no-single-statement-braces" }],
			output: `for (const item of items) {
	if (item.skip)
		continue;

	process(item);
}`,
		},
	],
});
