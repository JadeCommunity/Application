import { noUnsafeDictionaryType } from "../../src/rules/no-unsafe-dictionary-type.ts";
import { tester } from "../utilities/tester.ts";

tester.run("no-unsafe-dictionary-type", noUnsafeDictionaryType, {
	valid: [`type Labels = Record<string, string>;`, `function merge<T extends Record<string, unknown>>(value: T) {}`],
	invalid: [
		{
			code: `type Metadata = Record<string, unknown>;`,
			errors: [{ messageId: "no-unsafe-dictionary-type" }],
		},
		{
			code: `type Options = Record<string, any>;`,
			errors: [{ messageId: "no-unsafe-dictionary-type" }],
		},
		{
			code: `type OtherMetadata = { [key: string]: object };`,
			errors: [{ messageId: "no-unsafe-dictionary-type" }],
		},
	],
});
