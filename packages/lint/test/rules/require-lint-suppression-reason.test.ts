import { requireLintSuppressionReason } from "../../src/rules/require-lint-suppression-reason.ts";
import { tester } from "../utilities/tester.ts";

tester.run("require-lint-suppression-reason", requireLintSuppressionReason, {
	valid: [
		`// oxlint-disable-next-line import/no-default-export -- oxlint loads plugins from the default export
export default plugin;`,
		`// eslint-disable-next-line no-console -- startup banner
console.warn("ready");`,
		`// @ts-expect-error the library types miss this overload
call(1);`,
		`// The generated client lacks this field
// @ts-expect-error
call(1);`,
	],
	invalid: [
		{
			code: `// oxlint-disable-next-line import/no-default-export
export default plugin;`,
			errors: [{ messageId: "require-lint-suppression-reason" }],
		},
		{
			code: `run(); // oxlint-disable-line no-console`,
			errors: [{ messageId: "require-lint-suppression-reason" }],
		},
		{
			code: `// eslint-disable-next-line no-console
console.warn("ready");`,
			errors: [{ messageId: "require-lint-suppression-reason" }],
		},
		{
			code: `// @ts-ignore
call(1);`,
			errors: [{ messageId: "require-lint-suppression-reason" }],
		},
		{
			code: `// @ts-expect-error
call(1);`,
			errors: [{ messageId: "require-lint-suppression-reason" }],
		},
	],
});
