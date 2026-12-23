import { requireBlankLineAfterMultilineStatement } from "../../src/rules/require-blank-line-after-multiline-statement.ts";
import { tester } from "../utilities/tester.ts";

tester.run("require-blank-line-after-multiline-statement", requireBlankLineAfterMultilineStatement, {
	valid: [
		`function run(value: number) {
	if (value > 10) {
		return 10;
	}

	return value;
}`,
		`function run() {
	const names = users
		.map((user) => user.name)
		.join(", ");

	return names;
}`,
		`function parse(output: string) {
  let diagnostics: Diagnostic[];
  try {
    const parsed: unknown = JSON.parse(output);
    if (!Array.isArray(parsed))
      throw new Error("Unexpected output");

    diagnostics = parsed as Diagnostic[];
  } catch {
    return;
  }
}`,
	],
	invalid: [
		{
			code: `function run(value: number) {
	for (const item of items) {
		process(item);
	}
	return value;
}`,
			errors: [{ messageId: "require-blank-line-after-multiline-statement" }],
		},
		{
			code: `function run() {
	register({
		name: "core",
	});
	register({
		name: "theme",
	});
}`,
			errors: [{ messageId: "require-blank-line-after-multiline-statement" }],
		},
		{
			code: `function parse(output: string) {
  const parsed: unknown = JSON.parse(output);
  if (!Array.isArray(parsed))
    throw new Error("Unexpected output");
  return parsed;
}`,
			errors: [{ messageId: "require-blank-line-after-multiline-statement" }],
		},
		{
			code: `function run(items: Item[]) {
  for (const item of items)
    process(item);
  save();
}`,
			errors: [{ messageId: "require-blank-line-after-multiline-statement" }],
		},
	],
});
