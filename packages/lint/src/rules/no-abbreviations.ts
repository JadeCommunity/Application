import { visitDeclaredNames } from "../utilities/declared-names.ts";
import { createRule } from "../utilities/rule.ts";

const name = "no-abbreviations";

/** Abbreviations that are forbidden only as a whole name, such as `e` in `catch (e)`. */
const letters = ["e", "i", "j", "k", "n", "x", "v"];

/**
 * slopblock's word list, plus `app` and `id` from the naming rules of Jade's AGENTS.md. slopblock allows `id`, and
 * Jade does not.
 */
const words = [
	"ctx",
	"tx",
	"cfg",
	"conf",
	"config",
	"err",
	"ex",
	"exc",
	"req",
	"res",
	"resp",
	"db",
	"idx",
	"buf",
	"msg",
	"conn",
	"repo",
	"env",
	"tmp",
	"temp",
	"val",
	"arg",
	"args",
	"param",
	"params",
	"info",
	"util",
	"utils",
	"str",
	"num",
	"cnt",
	"ptr",
	"obj",
	"arr",
	"el",
	"elem",
	"acc",
	"cb",
	"func",
	"fn",
	"opt",
	"opts",
	"addr",
	"pwd",
	"auth",
	"src",
	"dst",
	"dest",
	"prev",
	"cur",
	"curr",
	"btn",
	"evt",
	"ev",
	"img",
	"dir",
	"pkg",
	"cmd",
	"attr",
	"attrs",
	"desc",
	"hdr",
	"stmt",
	"sig",
	"ext",
	"mgr",
	"svc",
	"srv",
	"calc",
	"perm",
	"perms",
	"lang",
	"loc",
	"qty",
	"ws",
	"app",
	"id",
];

const lowerCase = words.join("|");
const capitalized = words.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join("|");

/** A word of the list as a whole snake_case word, a camelCase prefix, a camelCase word or a PascalCase prefix. */
const abbreviation = new RegExp(
	[
		`^(${letters.join("|")})$`,
		`(^|_)(${lowerCase})(_|$)`,
		`^(${lowerCase})[A-Z0-9]`,
		`[a-z0-9](${capitalized})([A-Z0-9_]|$)`,
		`^(${capitalized})([A-Z0-9_]|$)`,
	].join("|"),
);

export const noAbbreviations = createRule({
	name,
	description: "Use full words in bindings, parameters, functions, fields and type names.",
	message: "{{name}} uses an abbreviation",
	note: "Spell the word out: transaction for tx, context for ctx, error for e or err, result or response for res, request for req, configuration for cfg or config, connection for conn, environment for env, index for i or idx, message for msg, information for info, utilities for utils, authentication for auth, extension for ext, application for app, identifier for id. Names fixed by a language, library or protocol keep their spelling.",
	create(context) {
		return visitDeclaredNames((identifier) => {
			if (abbreviation.test(identifier.name))
				context.report({ node: identifier, messageId: name, data: { name: identifier.name } });
		});
	},
});
