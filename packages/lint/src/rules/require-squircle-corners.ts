import type { ESTree } from "@oxlint/plugins";

import { createRule } from "../utilities/rule.ts";

const name = "require-squircle-corners";

/** A class that rounds a corner by a radius, behind any variants. Circles and pills (`full`) and square corners (`none`) are left out. */
const roundsCorner = /^(\S+:)?!?rounded(?!\S*-(full|none)!?$)(-\S+)?$/;

const squircle = /^(\S+:)?!?corner-squircle!?$/;

export const requireSquircleCorners = createRule({
	name,
	description: "Draw every rounded corner as a squircle.",
	message: "Add `corner-squircle` beside `{{class}}`",
	note: "Every rounded corner is a squircle, and NSH has no setting that makes it so for all of them. Keep both classes in one string. A circle or a pill takes `rounded-full`, which needs no other class.",
	create(context) {
		const check = (node: ESTree.Node, text: string) => {
			const classes = text.split(/\s+/);
			const rounded = classes.find((candidate) => roundsCorner.test(candidate));

			if (rounded !== undefined && !classes.some((candidate) => squircle.test(candidate)))
				context.report({ node, messageId: name, data: { class: rounded } });
		};

		return {
			Literal(node) {
				check(node, String(node.value));
			},
			TemplateLiteral(node) {
				check(node, node.quasis.map((quasi) => quasi.value.raw).join(""));
			},
		};
	},
});
