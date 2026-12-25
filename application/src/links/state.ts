import type { Navigation } from "../navigation/state";
import type { Drafts, NewSession } from "../sessions/drafts";
import type { Sessions } from "../sessions/state";
import type { Loss } from "./question";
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
	open: (link: string) => Promise<void>;

	/** What to tell the person about the last link, until they close it. It never repeats a text of the link. */
	message: Accessor<LinkMessage | undefined>;

	closeMessage: () => void;

	/** Throws the new session away. It asks first when the person changed what the link brought. */
	discard: () => Promise<void>;
};

/** The one place that acts on a link. `confirmLoss` asks before a text that was not sent is lost. */
export function createLinks(
	sessions: Sessions,
	drafts: Drafts,
	navigation: Navigation,
	confirmLoss: (loss: Loss) => Promise<boolean>,
): Links {
	const message = signal<LinkMessage>();
	let asks = false;

	const confirm = async (loss: Loss) => {
		asks = true;

		return confirmLoss(loss).finally(() => {
			asks = false;
		});
	};

	const hasImages = ({ identifier }: NewSession) => drafts.readImages(identifier).length > 0;

	const openSession = (session: string): LinkMessage | undefined => {
		if (!sessions.find(session)) return "sessionMissing";

		navigation.openSession(session);

		return undefined;
	};

	const openNewSession = async (name: string, prompt: string): Promise<LinkMessage | undefined> => {
		const project = sessions.starting.findProject(name);

		if (project === undefined) return "projectMissing";

		const current = drafts.newSession();
		const isSame = current?.settings.project === project && current.prompt === prompt;

		navigation.openNewSession();

		const isLoss = current !== undefined && (hasImages(current) || (isWritten(current.prompt) && !isSame));

		if (isLoss && !(await confirm("replace"))) return undefined;

		const settings = sessions.starting.complete({ project });
		drafts.newSession.set({ identifier: crypto.randomUUID(), settings, prompt, linkPrompt: prompt });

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
			case "settings":
				navigation.openSettings(route.page);

				return undefined;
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
		discard: async () => {
			const current = drafts.newSession();
			const isChanged = current !== undefined && current.prompt !== current.linkPrompt && isWritten(current.prompt);
			const isLoss = isChanged || (current !== undefined && hasImages(current));

			// What the link brought comes back with the link.
			if (isLoss && !(await confirm("discard"))) return;

			navigation.closeNewSession(true);
			drafts.newSession.set(undefined);
		},
	};
}
