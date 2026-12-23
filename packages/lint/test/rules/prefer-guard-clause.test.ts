import { preferGuardClause } from "../../src/rules/prefer-guard-clause.ts";
import { tester } from "../utilities/tester.ts";

tester.run("prefer-guard-clause", preferGuardClause, {
	valid: [
		// A body with only a comment has no if to report.
		`function save(user: User) {
	// Nothing to save yet.
}`,
		`function save(user: User) {
	if (!user.active) {
		return;
	}

	validate(user);
	store(user);
}`,
	],
	invalid: [
		{
			code: `function save(user: User) {
	if (user.active) {
		validate(user);
		store(user);
	}
}`,
			errors: [{ messageId: "prefer-guard-clause" }],
		},
		{
			code: `const save = (user: User) => {
	if (user.active) {
		validate(user);
		store(user);
	}
};`,
			errors: [{ messageId: "prefer-guard-clause" }],
		},
	],
});
