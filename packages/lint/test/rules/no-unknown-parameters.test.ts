import { noUnknownParameters } from "../../src/rules/no-unknown-parameters.ts";
import { tester } from "../utilities/tester.ts";

tester.run("no-unknown-parameters", noUnknownParameters, {
	valid: [
		`function save(user: User) {}`,
		`function isUser(value: unknown): value is User {
	return UserSchema.safeParse(value).success;
}`,
		`function assertUser(value: unknown): asserts value is User {}`,
		`class ApplicationError extends Error {
	constructor(message: string, cause: unknown) {
		super(message, { cause });
	}
}`,
		`function parse(values: Array<unknown>) {}`,
	],
	invalid: [
		{
			code: `function handle(input: unknown) {}`,
			errors: [{ messageId: "no-unknown-parameters" }],
		},
		{
			code: `const handle = (input: unknown | string) => input;`,
			errors: [{ messageId: "no-unknown-parameters" }],
		},
		{
			code: `class Store {
	public set(key: string, value?: unknown) {}
}`,
			errors: [{ messageId: "no-unknown-parameters" }],
		},
	],
});
