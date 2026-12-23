import { noUnknownReturns } from "../../src/rules/no-unknown-returns.ts";
import { tester } from "../utilities/tester.ts";

tester.run("no-unknown-returns", noUnknownReturns, {
	valid: [
		`function loadUser(): User {
	return parse(input);
}`,
		`async function loadUser(): Promise<User> {
	return parse(await fetchUser());
}`,
	],
	invalid: [
		{
			code: `function loadUser(): unknown {
	return input;
}`,
			errors: [{ messageId: "no-unknown-returns" }],
		},
		{
			code: `async function loadUser(): Promise<unknown> {
	return fetchUser();
}`,
			errors: [{ messageId: "no-unknown-returns" }],
		},
		{
			code: `const loadUser = (): PromiseLike<unknown> => fetchUser();`,
			errors: [{ messageId: "no-unknown-returns" }],
		},
	],
});
