import { preferEarlyContinue } from "../../src/rules/prefer-early-continue.ts";
import { tester } from "../utilities/tester.ts";

tester.run("prefer-early-continue", preferEarlyContinue, {
	valid: [
		// A body with only a comment has no if to report.
		`for (const user of users) {
	// Nothing to check yet.
}`,
		`for (const user of users) {
	if (!user.active) {
		continue;
	}

	validate(user);
	store(user);
}`,
	],
	invalid: [
		{
			code: `for (const user of users) {
	if (user.active) {
		validate(user);
		store(user);
	}
}`,
			errors: [{ messageId: "prefer-early-continue" }],
		},
		{
			code: `while (queue.length > 0) {
	if (ready) {
		process(queue.pop());
		notify();
	}
}`,
			errors: [{ messageId: "prefer-early-continue" }],
		},
	],
});
