import { noInlineTypeExports } from "../../src/rules/no-inline-type-exports.ts";
import { tester } from "../utilities/tester.ts";

tester.run("no-inline-type-exports", noInlineTypeExports, {
	valid: [
		`export type { Something } from "./module";
export { anotherThing } from "./module";`,
		`type Something = { name: string };
const anotherThing = 1;

export type { Something };
export { anotherThing };`,
		`const type = "user";

export { type };`,
		`const type = "user";

export { type as kind };`,
		`export { typeOf } from "./type-of";`,
	],
	invalid: [
		{
			code: `export { type Something, anotherThing } from "./module";`,
			errors: [{ messageId: "no-inline-type-exports" }],
		},
		{
			code: `export { type Something } from "./module";`,
			errors: [{ messageId: "no-inline-type-exports" }],
		},
		{
			code: `export { type Something as Alias, anotherThing } from "./module";`,
			errors: [{ messageId: "no-inline-type-exports" }],
		},
		{
			code: `type Something = { name: string };
const anotherThing = 1;

export { type Something, anotherThing };`,
			errors: [{ messageId: "no-inline-type-exports" }],
		},
		{
			code: `export {
	type BotDefinition,
	botDirectory,
	botKey,
} from "./bot";`,
			errors: [{ messageId: "no-inline-type-exports" }],
		},
	],
});
