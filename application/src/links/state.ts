import type { Navigation } from "../navigation/state";
import type { Drafts } from "../sessions/drafts";
import type { Sessions } from "../sessions/state";
import type { LinkRefusal, RefusedLink, Route } from "./route";
import type { Accessor } from "nsh";

import { signal } from "nsh";

import { readLink } from "./route";

/** Why a link opened nothing. */
export type LinkMessage =
	| LinkRefusal
	| "sessionMissing"
	| "projectMissing"
	| "pluginInstallation"
	| "pairing"
	| "plugin";

export type Links = {
	/** Opens what a link names. It changes only what the window shows. */
	open: (link: string) => Promise<void>;

	/** What to tell the person about the last link, until they close it. It never repeats a text of the link. */
	message: Accessor<LinkMessage | undefined>;

	closeMessage: () => void;
};

/** The one place that acts on a link. `confirmReplacement` asks before a link's text replaces one that was not sent. */
export function createLinks(
	sessions: Sessions,
	drafts: Drafts,
	navigation: Navigation,
	confirmReplacement: () => Promise<boolean>,
): Links {
	const message = signal<LinkMessage>();
	let asks = false;

	const openSession = (session: string): LinkMessage | undefined => {
		if (!sessions.find(session)) return "sessionMissing";

		navigation.openSession(session);

		return undefined;
	};

	const openNewSession = async (project: string, prompt: string): Promise<LinkMessage | undefined> => {
		const settings = sessions.settingsOf(project);

		if (!settings) return "projectMissing";

		const current = drafts.newSession();
		const isSame = current?.settings.project === project && current.prompt === prompt;

		navigation.openNewSession();

		if (current && current.prompt.trim() !== "" && !isSame) {
			asks = true;

			const replaces = await confirmReplacement().finally(() => {
				asks = false;
			});

			if (!replaces) return undefined;
		}

		drafts.newSession.set({ settings, prompt, linkPrompt: prompt });

		return undefined;
	};

	const follow = async (route: Route | RefusedLink): Promise<LinkMessage | undefined> => {
		switch (route.kind) {
			case "refused":
				return route.reason;
			case "session":
				return openSession(route.session);
			case "newSession":
				return openNewSession(route.project, route.prompt);
			default:
				return route.kind;
		}
	};

	return {
		open: async (link) => {
			// A link that comes during a question is dropped, so that a page cannot line up questions.
			if (asks) return;

			message.set(undefined);
			message.set(await follow(readLink(link)));
		},
		message,
		closeMessage: () => message.set(undefined),
	};
}
