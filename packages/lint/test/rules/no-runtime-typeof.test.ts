import { noRuntimeTypeof } from "../../src/rules/no-runtime-typeof.ts";
import { tester } from "../utilities/tester.ts";

tester.run("no-runtime-typeof", noRuntimeTypeof, {
	valid: [
		`if (typeof document === "undefined")
	return;`,
		`const parsed = UserSchema.parse(input);`,
	],
	invalid: [
		{
			code: `if (typeof input === "string")
	useName(input);`,
			errors: [{ messageId: "no-runtime-typeof" }],
		},
		{
			code: `switch (typeof value) {
	case "number":
		break;
}`,
			errors: [{ messageId: "no-runtime-typeof" }],
		},
	],
});
