import type { Session } from "./sessions/session";

import { Toast } from "@jade/components/toast";
import { t } from "nsh/i18n";

import { NoSession } from "./components/atoms/no-session";
import { SessionPath } from "./components/molecules/session-path";
import { Conversation } from "./components/organisms/conversation";
import { NewSession } from "./components/organisms/new-session";
import { SessionList } from "./components/organisms/session-list";
import { Shell } from "./components/templates/shell";
import { confirmReplacement } from "./links/question";
import { PROMPT_LIMIT } from "./links/route";
import { createLinks } from "./links/state";
import { createNavigation } from "./navigation/state";
import { createDrafts } from "./sessions/drafts";
import { formatCount } from "./sessions/format";
import { createSessions } from "./sessions/state";

type ApplicationProperties = {
	/** The name of the profile that the sessions belong to. */
	profile: string;

	/** The sessions at the start. */
	sessions: Session[];

	/** Calls `open` with each link that opens the application, the one that started it included. */
	listenToLinks: (open: (link: string) => void) => void;
};

/** The sessions, listed in the sidebar of the shell, and the open one in its panel. */
export function Application(properties: ApplicationProperties) {
	const sessions = createSessions(properties.sessions);
	const drafts = createDrafts();
	const navigation = createNavigation();
	const links = createLinks(sessions, drafts, navigation, confirmReplacement);

	const session = () => sessions.find(navigation.session());
	const newSession = () => (navigation.newSession() ? drafts.newSession() : undefined);

	// A desktop has room for a session beside the list, so it starts with the first one open.
	const [first] = sessions.found();

	if (first) navigation.openSession(first.identifier);

	properties.listenToLinks((link) => void links.open(link));

	return (
		<>
			<Shell
				sidebarOpen={navigation.sidebarOpen()}
				onSidebarOpenChange={navigation.setSidebarOpen}
				sidebarTitle={properties.profile}
				sidebar={
					<SessionList
						sessions={sessions.found()}
						selected={navigation.session()}
						search={sessions.search()}
						onSearch={(text) => sessions.search.set(text)}
						onSelect={navigation.openSession}
						onNewSession={() => {
							// Only a link starts a new session today (R-0055), so the button goes back to the one that waits.
							if (drafts.newSession()) navigation.openNewSession();
						}}
					/>
				}
				panelTitle={
					<If
						when={newSession()}
						else={<If when={session()}>{(open) => <SessionPath project={open().project} title={open().title} />}</If>}
					>
						{(draft) => <SessionPath project={draft().settings.project} title={t("newSession.title")} />}
					</If>
				}
				panel={
					<If
						when={newSession()}
						else={
							<If when={session()} else={<NoSession />}>
								{(open) => (
									// Each session has its own composer, so that neither the focus nor a key on its way reaches the next one.
									<Each of={[open()]} key={(shown) => shown.identifier}>
										{(shown) => (
											<Conversation
												session={shown()}
												draft={drafts.read(shown().identifier)}
												onDraftChange={(text) => drafts.write(shown().identifier, text)}
												onSend={(text) => {
													sessions.send(shown().identifier, text);
													drafts.write(shown().identifier, "");
												}}
											/>
										)}
									</Each>
								)}
							</If>
						}
					>
						{(draft) => (
							<NewSession
								draft={draft()}
								onPromptChange={(prompt) => drafts.newSession.set({ ...draft(), prompt })}
								onSend={(text) => {
									navigation.openSession(sessions.start(draft().settings, text));
									drafts.newSession.set(undefined);
								}}
								onDiscard={() => {
									navigation.closeNewSession();
									drafts.newSession.set(undefined);
								}}
							/>
						)}
					</If>
				}
			/>
			<If when={links.message()}>
				{(message) => (
					<Toast
						text={t(`links.messages.${message()}`, { limit: formatCount(PROMPT_LIMIT) })}
						closeLabel={t("links.close")}
						onClose={links.closeMessage}
					/>
				)}
			</If>
		</>
	);
}
