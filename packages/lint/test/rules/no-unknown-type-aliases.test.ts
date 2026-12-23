import { noUnknownTypeAliases } from "../../src/rules/no-unknown-type-aliases.ts";
import { tester } from "../utilities/tester.ts";

tester.run("no-unknown-type-aliases", noUnknownTypeAliases, {
	valid: [`type UserID = string;`, `type Payload<T> = { data: T };`],
	invalid: [
		{
			code: `type ExternalValue = unknown;`,
			errors: [{ messageId: "no-unknown-type-aliases" }],
		},
	],
});
