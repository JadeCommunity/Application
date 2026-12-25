import type { Navigation } from "../navigation/state";
import type { Drafts } from "../sessions/drafts";
import type { Sessions } from "../sessions/state";
import type { LinkRefusal, RefusedLink, Route } from "./route";
import type { Accessor } from "nsh";

import { signal } from "nsh";

import { isWritten } from "../sessions/drafts";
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
	open: (link: string) => void;

	/** What to tell the person about the last link, until they close it. It never repeats a text of the link. */
	message: Accessor<LinkMessage | undefined>;

	closeMessage: () => void;

	/** Throws a new session away. It asks first when the person changed what the link brought. */
	discard: (newSession: string) => Promise<void>;
};

/** The one place that acts on a link. `confirmDiscard` asks before a text that the person wrote is lost. */
export function createLinks(
	sessions: Sessions,
	drafts: Drafts,
	navigation: Navigation,
	confirmDiscard: () => Promise<boolean>,
): Links {
	const message = signal<LinkMessage>();
	let asks = false;

	const confirm = async () => {
		asks = true;

		return confirmDiscard().finally(() => {
			asks = false;
		});
	};

	const hasImages = (newSession: string) => drafts.readImages(newSession).length > 0;

	const openSession = (session: string): LinkMessage | undefined => {
		if (!sessions.find(session)) return "sessionMissing";

		navigation.openSession(session);

		return undefined;
	};

	/** A link has a new session of its own, and never touches another. The same link again opens the one that it has. */
	const openNewSession = (name: string, prompt: string): LinkMessage | undefined => {
		const project = sessions.starting.findProject(name);

		if (project === undefined) return "projectMissing";

		const same = drafts
			.newSessions()
			.find(
				({ identifier, settings, linkPrompt, isDeleted }) =>
					!isDeleted &&
					linkPrompt === prompt &&
					settings.project === project &&
					drafts.read(identifier) === prompt &&
					!hasImages(identifier),
			);

		navigation.openNewSession(
			same?.identifier ??
				drafts.begin({
					settings: sessions.starting.complete({ project }),
					projectName: name,
					text: prompt,
					linkPrompt: prompt,
				}),
		);

		return undefined;
	};

	const follow = (route: Route | RefusedLink): LinkMessage | undefined => {
		switch (route.kind) {
			case "refused":
				return route.reason;
			case "session":
				return openSession(route.session);
			case "newSession":
				return openNewSession(route.project, route.prompt);
			case "settings":
				navigation.openSettings(route.page);

				return undefined;
			default:
				return route.kind;
		}
	};

	return {
		open: (link) => {
			// A link that comes during a question is dropped, so that a page cannot line up questions.
			if (asks) return;

			message.set(follow(readLink(link)));
		},
		message,
		closeMessage: () => message.set(undefined),
		discard: async (newSession) => {
			const text = drafts.read(newSession);
			const isChanged = isWritten(text) && text !== drafts.findNewSession(newSession)?.linkPrompt;

			// What the link brought comes back with the link.
			if ((isChanged || hasImages(newSession)) && !(await confirm())) return;

			navigation.closeNewSession(true);
			drafts.remove(newSession);
		},
	};
}
