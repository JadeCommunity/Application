import { visitDeclaredNames } from "../utilities/declared-names.ts";
import { createRule } from "../utilities/rule.ts";

const name = "no-shape-in-names";

// oxlint-disable-next-line slopblock/no-shape-in-names -- the rule is named after the word it forbids
export const noShapeInNames = createRule({
	name,
	description: "Do not use `shape` in declared names.",
	message: "{{name}} contains the word shape",
	note: "Use a specific name such as `User` or `UserInput`. The rule skips members owned by a library, such as Zod's `schema.shape`.",
	create(context) {
		return visitDeclaredNames((identifier) => {
			if (/shape/i.test(identifier.name))
				context.report({ node: identifier, messageId: name, data: { name: identifier.name } });
		});
	},
});
