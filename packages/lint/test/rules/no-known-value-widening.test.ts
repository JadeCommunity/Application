import { noKnownValueWidening } from "../../src/rules/no-known-value-widening.ts";
import { tester } from "../utilities/tester.ts";

tester.run("no-known-value-widening", noKnownValueWidening, {
	valid: [
		`const handlers = {
	start: startHandler,
} satisfies Record<string, Handler>;`,
		`const cache: Record<string, User> = {};`,
		`const variables: Record<ColorScheme, string> = { dark: "#000", light: "#fff" };`,
	],
	invalid: [
		{
			code: `const handlers: Record<string, Handler> = {
	start: startHandler,
};`,
			errors: [{ messageId: "no-known-value-widening" }],
		},
		{
			code: `const payload: unknown = "ready";`,
			errors: [{ messageId: "no-known-value-widening" }],
		},
		{
			code: `const tokens: { [key: string]: string } = { primary: "#fff" };`,
			errors: [{ messageId: "no-known-value-widening" }],
		},
	],
});
