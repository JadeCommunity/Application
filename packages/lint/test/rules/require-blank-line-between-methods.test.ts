import { requireBlankLineBetweenMethods } from "../../src/rules/require-blank-line-between-methods.ts";
import { tester } from "../utilities/tester.ts";

tester.run("require-blank-line-between-methods", requireBlankLineBetweenMethods, {
	valid: [
		`class Store {
	private value = 1;
	private other = 2;

	public load() {
		if (ready) {
			prepare();
		}
		return this.value;
	}

	public save() {}
}`,
	],
	invalid: [
		{
			code: `class Store {
	public load() {
		return this.value;
	}
	public save() {}
}`,
			errors: [{ messageId: "require-blank-line-between-methods" }],
		},
	],
});
