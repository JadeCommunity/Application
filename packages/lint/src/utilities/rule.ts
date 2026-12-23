import type { Context, Rule, Visitor } from "@oxlint/plugins";

import { defineRule } from "@oxlint/plugins";

type RuleDefinition = {
	name: string;
	description: string;
	message: string;
	note: string;
	fixable?: "code";
	create: (context: Context) => Visitor;
};

/**
 * Defines a slopblock rule. Its message is slopblock's message and note joined, under a message ID equal to the rule's
 * name, and like every slopblock TypeScript rule it skips declaration files.
 */
export function createRule(definition: RuleDefinition): Rule {
	return defineRule({
		meta: {
			type: "suggestion",
			docs: {
				description: definition.description,
				url: `https://github.com/ceopaludetto/slopblock/blob/main/rules/${definition.name}/typescript.yml`,
			},
			fixable: definition.fixable,
			messages: { [definition.name]: `${definition.message}. ${definition.note}` },
			schema: [],
		},
		create(context) {
			if (context.filename.endsWith(".d.ts")) return {};

			return definition.create(context);
		},
	});
}
