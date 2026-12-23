import { preferTypeAlias } from "../../src/rules/prefer-type-alias.ts";
import { tester } from "../utilities/tester.ts";

tester.run("prefer-type-alias", preferTypeAlias, {
	valid: [
		`declare interface Window {
	analytics: Analytics;
}`,
		// slopblock skips declaration files.
		{
			code: `interface User {
	id: string;
}`,
			filename: "types.d.ts",
		},
		`type User = {
	id: string;
};`,
		`declare module "uniwind" {
	export interface UniwindConfig {
		themes: readonly ["light", "dark"];
	}
}`,
		`declare global {
	interface Window {
		analytics: Analytics;
	}
}`,
	],
	invalid: [
		{
			code: `declare namespace Legacy {}
interface User {
	id: string;
}`,
			errors: [{ messageId: "prefer-type-alias", data: { name: "User" } }],
		},
		{
			code: `interface User {
	id: string;
}`,
			errors: [{ messageId: "prefer-type-alias" }],
		},
		{
			code: `export interface ButtonProps extends HTMLProps {
	variant: "primary" | "secondary";
}`,
			errors: [{ messageId: "prefer-type-alias" }],
		},
	],
});
