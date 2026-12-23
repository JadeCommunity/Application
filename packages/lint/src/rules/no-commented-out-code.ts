import { createRule } from "../utilities/rule.ts";
import { commentText } from "../utilities/syntax.ts";

const name = "no-commented-out-code";

/** Common code shapes: attributes, decorators, lines ending in `;` or `{`, closing braces, calls and assignments. */
const code =
	/^\/\/[^/!]\s*(#!?\[.*|@[A-Za-z]\w*(\(.*\))?|.*[;{]|\}[;,)]*|.*\{\s*\}|[A-Za-z_][\w:.<>]*\(.*\)[;,]?|[A-Za-z_]\w*\s*[:=]\s*.+[,;])\s*$/;

/** Directives and markers that look like code. `oxlint-` joins slopblock's list because this repository uses oxlint. */
const directive =
	/^\/\/\s*(ignore|ignore_for_file|eslint-|oxlint-|@ts-|biome-ignore|prettier-ignore|TODO|FIXME|SAFETY|NOTE)/;

export const noCommentedOutCode = createRule({
	name,
	description: "Delete code left in comments.",
	message: "Delete this commented-out code",
	note: "Git keeps the old version if you need it back.",
	create(context) {
		const sourceCode = context.sourceCode;

		return {
			Program() {
				for (const comment of sourceCode.getAllComments()) {
					const text = commentText(sourceCode, comment);
					if (code.test(text) && !directive.test(text)) context.report({ node: comment, messageId: name });
				}
			},
		};
	},
});
