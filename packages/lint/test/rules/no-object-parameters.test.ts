import { noObjectParameters } from "../../src/rules/no-object-parameters.ts";
import { tester } from "../utilities/tester.ts";

tester.run("no-object-parameters", noObjectParameters, {
	valid: [`function save(user: User) {}`, `function keys<T extends object>(value: T) {}`],
	invalid: [
		{
			code: `function save(value: object) {}`,
			errors: [{ messageId: "no-object-parameters" }],
		},
		{
			code: `const save = (value: object | null) => value;`,
			errors: [{ messageId: "no-object-parameters" }],
		},
	],
});
