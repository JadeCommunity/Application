import { HIDDEN_CHARACTER } from "../hidden-characters";

/** The most characters that the prompt of a link may have. */
export const PROMPT_LIMIT = 4000;

/** Why a link opens nothing. */
export type LinkRefusal = "invalid" | "promptTooLong" | "promptHidden";

/**
 * What a `jade://` link asks for. README.md has the form of each. The last three do not work yet, so nothing that comes
 * after their name is read. A pairing carries a secret.
 */
export type Route =
	| { kind: "session"; session: string }
	| { kind: "newSession"; project: string; prompt: string }
	| { kind: "settings"; page: string }
	| { kind: "pluginInstallation" }
	| { kind: "pairing" }
	| { kind: "plugin" };

export type RefusedLink = { kind: "refused"; reason: LinkRefusal };

const SESSION = /^jade:\/\/session\/([\w-]+)$/i;
const NEW_SESSION = /^jade:\/\/new-session\?([^#]+)$/i;
const SETTINGS = /^jade:\/\/settings\/(general|appearance|language|projects|plugins)$/i;
const PLUGIN_INSTALLATION = /^jade:\/\/install-plugin(?![\w-])/i;
const PAIRING = /^jade:\/\/pair(?![\w-])/i;
const PLUGIN = /^jade:\/\/plugin\//i;

// What a person who reads the prompt would miss: control characters, characters that are not drawn or that turn the order
// of the others around, and a gap that looks like the end.
const HIDDEN = new RegExp(String.raw`${HIDDEN_CHARACTER}|\s{41,}`, "u");

// The joiners and the variation selector that emoji and some scripts need, one at a time after a visible character.
const JOINERS =
	/(?<=[^\p{Default_Ignorable_Code_Point}\p{White_Space}])(?:\uFE0F?\u200D|\uFE0F|\u200C)(?=\P{Default_Ignorable_Code_Point}|$)/gu;

/** Reads a link, which any page or program can write. What does not fit a form exactly is refused, never guessed. */
export function readLink(link: string): Route | RefusedLink {
	const session = SESSION.exec(link)?.[1];

	if (session !== undefined) return { kind: "session", session };

	const parameters = NEW_SESSION.exec(link)?.[1];

	if (parameters !== undefined) return readNewSession(new URLSearchParams(parameters));

	const page = SETTINGS.exec(link)?.[1];

	// The language had a page of its own before, and links to it are still around.
	if (page !== undefined) return { kind: "settings", page: page.toLowerCase().replace("language", "general") };

	if (PLUGIN_INSTALLATION.test(link)) return { kind: "pluginInstallation" };

	if (PAIRING.test(link)) return { kind: "pairing" };

	if (PLUGIN.test(link)) return { kind: "plugin" };

	return { kind: "refused", reason: "invalid" };
}

function readNewSession(parameters: URLSearchParams): Route | RefusedLink {
	const project = parameters.get("project");
	const prompt = parameters.get("prompt");

	// With both there, a third parameter is an unknown one or one of them again.
	if (parameters.size !== 2 || !project || !prompt?.trim()) return { kind: "refused", reason: "invalid" };

	if (prompt.length > PROMPT_LIMIT) return { kind: "refused", reason: "promptTooLong" };

	if (HIDDEN.test(prompt.replace(JOINERS, ""))) return { kind: "refused", reason: "promptHidden" };

	return { kind: "newSession", project, prompt };
}
