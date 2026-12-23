import type { ESTree } from "@oxlint/plugins";

import { createRule } from "../utilities/rule.ts";

const name = "require-blank-line-between-methods";

export const requireBlankLineBetweenMethods = createRule({
	name,
	description: "Leave a blank line after each multi-line member of a class body.",
	message: "Leave a blank line after this multi-line class member",
	note: "In a class body, leave a blank line between a multi-line member such as a method and the next member.",
	create(context) {
		const lines = context.sourceCode.lines;

		return {
			ClassBody(body: ESTree.ClassBody) {
				for (const member of body.body.slice(0, -1)) {
					const { start, end } = member.loc;
					if (start.line === end.line || !/^[)\]}]+;?$/.test((lines[end.line - 1] ?? "").trim())) continue;

					if (/^[ \t]*[^\s)\]}]/.test(lines[end.line] ?? "")) context.report({ node: member, messageId: name });
				}
			},
		};
	},
});
