import { noShapeInNames } from "../../src/rules/no-shape-in-names.ts";
import { tester } from "../utilities/tester.ts";

tester.run("no-shape-in-names", noShapeInNames, {
	valid: [
		`interface User {
	id: string;
}`,
		`const fields = schema.shape;`,
	],
	invalid: [
		{
			code: `interface UserShape {
	id: string;
}`,
			errors: [{ messageId: "no-shape-in-names" }],
		},
		{
			code: `const responseShape = z.object({});`,
			errors: [{ messageId: "no-shape-in-names" }],
		},
		{
			code: `type ShapeOfUser = { id: string };`,
			errors: [{ messageId: "no-shape-in-names" }],
		},
	],
});
