import { noElse } from "../../src/rules/no-else.ts";
import { tester } from "../utilities/tester.ts";

tester.run("no-else", noElse, {
	valid: [
		`function sign(value: number) {
	if (value < 0) {
		return -1;
	}

	return value === 0 ? 0 : 1;
}`,
	],
	invalid: [
		{
			code: `if (first) {
	run();
} else if (second) {
	stop();
} else {
	wait();
}`,
			errors: [
				// Columns start at 0: the report runs from the else keyword to the end of its block.
				{ messageId: "no-else", line: 3, column: 2, endLine: 7, endColumn: 1 },
				{ messageId: "no-else", line: 5, column: 2, endLine: 7, endColumn: 1 },
			],
		},
		{
			code: `function sign(value: number) {
	if (value < 0) {
		return -1;
	} else {
		return 1;
	}
}`,
			errors: [{ messageId: "no-else" }],
		},
	],
});
