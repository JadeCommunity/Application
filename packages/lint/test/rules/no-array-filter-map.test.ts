import { noArrayFilterMap } from "../../src/rules/no-array-filter-map.ts";
import { tester } from "../utilities/tester.ts";

tester.run("no-array-filter-map", noArrayFilterMap, {
	valid: [
		`const emails = users.values()
	.filter((user) => user.active)
	.map((user) => user.email)
	.toArray();`,
		`const emails = users.flatMap((user) => user.active ? [user.email] : []);`,
	],
	invalid: [
		{
			code: `const emails = users.filter((user) => user.active).map((user) => user.email);`,
			errors: [{ messageId: "no-array-filter-map" }],
		},
		{
			code: `const found = users.map(lookup).filter((value) => value !== undefined);`,
			errors: [{ messageId: "no-array-filter-map" }],
		},
	],
});
