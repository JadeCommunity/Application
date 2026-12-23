import { noChainedTypeAssertions } from "../../src/rules/no-chained-type-assertions.ts";
import { tester } from "../utilities/tester.ts";

tester.run("no-chained-type-assertions", noChainedTypeAssertions, {
	valid: [`const user = input as User;`, `const values = [1, 2] as const;`],
	invalid: [
		{
			code: `const user = input as object as User;`,
			errors: [{ messageId: "no-chained-type-assertions" }],
		},
		{
			code: `const user = input as unknown as User;`,
			errors: [{ messageId: "no-chained-type-assertions" }],
		},
	],
});
