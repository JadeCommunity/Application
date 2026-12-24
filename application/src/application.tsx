import type { ViewTabsRef } from "./components/organisms/view-tabs";
import type { WindowPart } from "./components/templates/shell";
import type { PreferencesState } from "./preferences/state";
import type { ChoiceFailure } from "./sessions/choices";
import type { SessionStart } from "./sessions/control-source";
import type { ReadingPlace } from "./sessions/session";
import type { SessionSource } from "./sessions/source";
import type { NewSessionSettings } from "./sessions/starting";
import type { SessionView } from "./views/registry";
import type { InputRef } from "nsh";

import { Banner } from "@jade/components/banner";
import { panelLeftIcon, panelRightIcon, plusIcon, settingsIcon, xIcon } from "@jade/icons";
import { cleanup, computed, effect, inputModality, keymap, platform, signal, untracked, windowSize } from "nsh";
import { currentWindow } from "nsh/desktop";
import { t } from "nsh/i18n";

import { commandRegistry } from "./commands/registry";
import { NoSession } from "./components/atoms/no-session";
import { conversationWidth } from "./components/conversation-width";
import { HostBanner } from "./components/molecules/host-banner";
import { HostProblem } from "./components/molecules/host-problem";
import { SessionPath } from "./components/molecules/session-path";
import { CommandCenter } from "./components/organisms/command-center";
import { Conversation } from "./components/organisms/conversation";
import { NewSession } from "./components/organisms/new-session";
import { SessionList } from "./components/organisms/session-list";
import { Settings } from "./components/organisms/settings";
import { ViewPanel } from "./components/organisms/view-panel";
import { ViewTabs } from "./components/organisms/view-tabs";
import { SETTLING_ICONS } from "./components/settling-icons";
import { Shell } from "./components/templates/shell";
import { BOTH_SIDES_WIDTH } from "./components/templates/shell/widths";
import { confirmLoss } from "./links/question";
import { PROMPT_LIMIT } from "./links/route";
import { createLinks } from "./links/state";
import { createNavigation } from "./navigation/state";
import { agentIdentifier } from "./sessions/agents";
import { newSessionChoices, sessionChoices } from "./sessions/choices";
import { createDrafts, isWritten } from "./sessions/drafts";
import { formatCount } from "./sessions/format";
import { groupSessions } from "./sessions/groups";
import { requestsOf } from "./sessions/requests";
import { settlingOf } from "./sessions/session";
import { createSessions } from "./sessions/state";
import { viewRegistry } from "./views/registry";

type ApplicationProperties = {
	/** The name of the profile that the sessions belong to. */
	profile: string;

	/** Where the sessions come from. */
	sessions: SessionSource;

	preferences: PreferencesState;

	/** Calls `open` with each link that opens the application, the one that started it included. */
	listenToLinks: (open: (link: string) => void) => void;
};

/** The sessions, listed in the sidebar of the shell, and the open one in its panel, with its views beside it. */
export function Application(properties: ApplicationProperties) {
	const sessions = createSessions(properties.sessions);
	const { controls, host, starting } = sessions;
	const drafts = createDrafts();
	const places = new Map<string, ReadingPlace | undefined>();
	const navigation = createNavigation({
		views: viewRegistry.entries,
		narrow: () => windowSize().width < BOTH_SIDES_WIDTH,
	});

	const links = createLinks(sessions, drafts, navigation, confirmLoss);

	// The person left the new session, so an empty one has nothing to come back for.
	effect(() => {
		if (!navigation.newSession()) untracked(drafts.forgetEmpty);
	});

	const session = () => sessions.find(navigation.session());

	// A session that opens comes in sight, so the group of a settled one opens too. The person can fold it again.
	effect(() => {
		const opened = navigation.session();

		if (untracked(() => sessions.find(opened))?.state === "settled") navigation.setSettledOpen(true);
	});

	const newSession = () => (navigation.newSession() ? drafts.newSession() : undefined);

	// A key in its text changes the draft and not what the list and the header show of it.
	const newSettings = computed(() => drafts.newSession()?.settings);
	const unstarted = computed(() => {
		const settings = newSettings();

		return settings && starting.describe(starting.complete(settings));
	});

	const canShowViewPanel = computed(() => navigation.panel() !== undefined);

	// The views of every session stay drawn in it, also while none of those sessions is open.
	const hasViewPanel = computed(
		() => viewRegistry.entries().length > 0 || navigation.panels().some((panel) => panel.tabs.length > 0),
	);

	/** The input of the composer that shows. */
	let composerInput: InputRef | undefined;

	const window = currentWindow();

	properties.listenToLinks((link) => {
		// What a link opens shows here, and the window of the settings may be in front.
		window.focus();

		// It can name a session of a host that has not answered yet.
		sessions.whenLoaded(() => void links.open(link));
	});

	const canStartSession = () => sessions.hasMessages;

	/** Whether the panel has a conversation, which stays while the host is away. */
	const showsConversation = () => session() !== undefined || newSession() !== undefined;

	/** The host did not start or cannot be used, and nothing else shows. */
	const hostProblem = () => {
		const notice = host?.notice();

		return showsConversation() || notice?.kind === "connecting" || notice?.kind === "reconnecting" ? undefined : notice;
	};

	/** The host is away, or cannot be used while a conversation shows. Without one, the panel says the rest in its middle. */
	const hasHostBanner = () => {
		const notice = host?.notice();

		return notice !== undefined && (showsConversation() || notice.kind === "reconnecting");
	};

	/** Why there is no conversation. Nothing says so before the sessions are there, or before the wait for them is long. */
	const emptyPanelText = () => {
		if (sessions.isLoaded()) return t(sessions.hasMessages ? "noSession.text" : "noSession.unavailable");

		return host?.notice()?.kind === "connecting" ? t("host.connecting") : "";
	};

	// The composer takes the caret as it shows, or here when it shows already.
	const openSession = (identifier: string) => {
		navigation.openSession(identifier, true);
		composerInput?.focus();
	};
	const openNewSession = () => {
		navigation.openNewSession(true);
		composerInput?.focus();
	};

	// A press of the pointer on a button takes the caret out of the composer and gives it to nothing, so what the press did
	// gives it back. The keyboard stays on the button that it pressed.
	const pointerPressed = () => inputModality() === "pointer";

	/**
	 * Shows the new session, which starts in the project of the open one or in the last one used. One with a text waits for
	 * the person as it is.
	 */
	const showNewSession = () => {
		if (!drafts.newSession())
			drafts.newSession.set({
				identifier: crypto.randomUUID(),
				settings: starting.complete({ project: starting.projectAfter(session()) }),
				prompt: "",
			});

		openNewSession();
	};

	// A desktop has room for a session beside the list, so it starts with the first one of the list open, or with a new one
	// when there is none. The person may have opened something else by the time that a host gives its sessions.
	sessions.whenLoaded(() => {
		if (session() || newSession()) return;

		const [firstGroup] = groupSessions(sessions.all());

		if (firstGroup) return navigation.openSession(firstGroup.sessions[0].identifier);

		if (canStartSession()) showNewSession();
	});

	/** What the person asked for and did not happen, until they close the message or ask for something else. */
	const failure = signal<ChoiceFailure>();

	const changeSettings = (settings: NewSessionSettings) =>
		drafts.newSession.update((draft) => draft && { ...draft, settings });

	const createProject = async () => {
		failure.set(undefined);

		const project = await controls?.newProject().catch(() => failure.set("project"));
		const settings = newSettings();

		if (project && settings) changeSettings({ ...settings, project: project.identifier });
	};

	/** Ends the turn of a session, which runs also while it waits for the person. Without one there is nothing to end. */
	const stopOf = (identifier: string) => {
		const state = sessions.find(identifier)?.state;

		if (!controls || (state !== "working" && state !== "waiting")) return undefined;

		return () => {
			failure.set(undefined);
			controls.cancel(identifier).catch(() => failure.set("stop"));
		};
	};

	/** Throws the new session away. Another one takes its place when there is nothing else to show. */
	const discardNewSession = async () => {
		await links.discard();

		if (canStartSession() && !session() && !newSession()) showNewSession();
	};

	const start = (settings: SessionStart, text: string, fieldHeight: number) => {
		const draft = drafts.newSession();

		if (!draft) return;

		starting.remember(settings);
		sessions.start(draft.identifier, settings, text);
		navigation.startSession(draft.identifier, fieldHeight);
		drafts.newSession.set(undefined);
	};

	// The command center lists the commands in this order, so the main action of the window comes first.
	cleanup(
		commandRegistry.register({
			identifier: "session.new",
			icon: plusIcon,
			label: () => t("sessionList.newSession"),
			words: () => t("sessionList.words"),
			shortcut: "mod+n",
			available: canStartSession,
			run: showNewSession,
		}),
	);

	// A host cannot bring a session back, and the command then says what cannot be done.
	const settlingName = () => settlingOf(session()) ?? (session()?.state === "settled" ? "bringBack" : "settle");

	cleanup(
		commandRegistry.register({
			identifier: "session.settle",
			get icon() {
				return SETTLING_ICONS[settlingName()];
			},
			label: () => t(`session.${settlingName()}`),
			words: () => t("session.words"),
			available: () => settlingOf(session()) !== undefined,
			run: () => {
				const open = session();
				const settling = settlingOf(open);

				if (open && settling) sessions[settling](open.identifier);
			},
		}),
	);

	cleanup(
		commandRegistry.register({
			identifier: "sidebar.toggle",
			icon: panelLeftIcon,
			label: () => t(navigation.sidebarOpen() ? "sidebar.hide" : "sidebar.show"),
			words: () => t("sidebar.words"),
			shortcut: "mod+b",
			run: () => navigation.setSidebarOpen(!navigation.sidebarOpen()),
		}),
	);

	cleanup(
		commandRegistry.register({
			identifier: "settings.open",
			icon: settingsIcon,
			label: () => t("settings.open"),
			words: () => t("settings.words"),
			shortcut: "mod+,",
			run: () => navigation.openSettings(),
		}),
	);

	effect(() => {
		if (canShowViewPanel())
			cleanup(
				commandRegistry.register({
					identifier: "viewPanel.toggle",
					icon: panelRightIcon,
					label: () => t(navigation.panelOpen() ? "viewPanel.hide" : "viewPanel.show"),
					words: () => t("viewPanel.words"),
					shortcut: "mod+alt+b",
					run: () => navigation.setPanelOpen(!navigation.panelOpen()),
				}),
			);
	});

	let viewTabs: ViewTabsRef | undefined;

	/** Where the keyboard is, or was before the command center took it. */
	let keyboardPart: WindowPart | undefined;

	const showsTab = computed(() => navigation.panelOpen() && navigation.panel()?.selected !== undefined);

	const closeTab = () => {
		const selected = navigation.panel()?.selected;

		if (selected === undefined) return;

		navigation.closeTab(selected);

		// What had the keyboard can go with the tab, such as a field in its view.
		if (keyboardPart === "viewPanel") viewTabs?.focus();
	};

	effect(() => {
		if (showsTab())
			cleanup(
				commandRegistry.register({
					identifier: "viewPanel.closeTab",
					icon: xIcon,
					label: () => t("viewPanel.closeTab"),
					shortcut: "mod+w",
					run: closeTab,
				}),
			);
	});

	// Without a tab, macOS closes the window with Command+W by itself. It also does it for the repeats of a held one, which
	// may have just closed the last tab, and a binding hears only a new press.
	if (platform.os === "macos") keymap.bind("mod+w", () => window.close());

	const openView = (view: SessionView) => {
		navigation.openView(view);

		// What the keyboard pressed can go as the view opens, such as an item of a menu.
		if (inputModality() === "keyboard") viewTabs?.focus();
	};

	return (
		<>
			<Shell
				sidebarOpen={navigation.sidebarOpen()}
				onSidebarOpenChange={(open) => {
					navigation.setSidebarOpen(open);

					if (pointerPressed()) composerInput?.focus();
				}}
				sidebarTitle={properties.profile}
				sidebar={
					<SessionList
						sessions={sessions.found()}
						loaded={sessions.isLoaded()}
						selected={navigation.session()}
						search={sessions.search()}
						onSearch={(text) => sessions.search.set(text)}
						onSelect={openSession}
						hasDraft={drafts.has}
						newSession={unstarted()}
						newSessionHasDraft={isWritten(drafts.newSession()?.prompt ?? "")}
						newSessionOpen={navigation.newSession()}
						onSelectNewSession={openNewSession}
						settledOpen={navigation.settledOpen()}
						onSettledOpenChange={(open) => {
							navigation.setSettledOpen(open);

							if (pointerPressed()) composerInput?.focus();
						}}
						onSettling={(identifier, settling) => {
							sessions[settling](identifier);

							if (pointerPressed()) composerInput?.focus();
						}}
						onOpenSettings={() => {
							// The composer has the caret when the window of the settings closes.
							if (pointerPressed()) composerInput?.focus();

							navigation.openSettings();
						}}
						canStartSession={canStartSession()}
						onNewSession={showNewSession}
					/>
				}
				panelTitle={
					<If
						when={newSession()}
						else={<If when={session()}>{(open) => <SessionPath project={open().project} title={open().title} />}</If>}
					>
						{() => <SessionPath project={unstarted()?.project} title={t("newSession.title")} />}
					</If>
				}
				panel={
					<>
						<If when={hasHostBanner() ? host : undefined}>
							{(link) => (
								<HostBanner
									host={link()}
									onAct={() => {
										if (pointerPressed()) composerInput?.focus();
									}}
								/>
							)}
						</If>
						<If when={failure()}>
							{(kind) => (
								<Banner
									attention
									text={t(`failures.${kind()}`)}
									close={{
										label: t("failures.close"),
										onPress: () => {
											failure.set(undefined);
											composerInput?.focus();
										},
									}}
									surfaceClass={conversationWidth}
								/>
							)}
						</If>
						<If when={links.message()}>
							{(message) => (
								<Banner
									text={t(`links.messages.${message()}`, { limit: formatCount(PROMPT_LIMIT) })}
									close={{
										label: t("links.close"),
										onPress: () => {
											links.closeMessage();

											// The button goes with the message, and the caret would be nowhere.
											composerInput?.focus();
										},
									}}
									surfaceClass={conversationWidth}
								/>
							)}
						</If>
						<If
							when={newSession()}
							else={
								<If
									when={session()}
									else={
										<If when={hostProblem()} else={<NoSession text={emptyPanelText()} />}>
											{(problem) => (
												<HostProblem
													state={problem()}
													trying={host?.state().kind === "connecting"}
													onTryAgain={() => host?.tryAgain()}
													onOpenLog={() => host?.openLog()}
												/>
											)}
										</If>
									}
								>
									{(open) => (
										// Each session has its own composer, so that neither the focus nor a key on its way reaches the next one.
										<Each of={[open()]} key={(shown) => shown.identifier}>
											{(shown) => (
												<Conversation
													session={shown()}
													unavailable={sessions.hasMessages ? undefined : t("conversation.unavailable")}
													startedFrom={navigation.startedFrom()}
													place={places.get(shown().identifier)}
													onPlaceChange={(place) => places.set(shown().identifier, place)}
													draft={drafts.read(shown().identifier)}
													autoFocus={navigation.focusesComposer()}
													inputRef={(input) => (composerInput = input)}
													onDraftChange={(text) => drafts.write(shown().identifier, text)}
													choices={sessionChoices(controls, {
														session: shown(),
														agent: agentIdentifier(shown().agent),
														onUse: starting.remember,
														onFailureChange: (kind) => failure.set(kind),
													})}
													requests={requestsOf(controls, drafts, shown().identifier)}
													onSend={(text) => {
														sessions.send(shown().identifier, text);
														drafts.write(shown().identifier, "");
													}}
													onStop={stopOf(shown().identifier)}
												/>
											)}
										</Each>
									)}
								</If>
							}
						>
							{(draft) => {
								const settings = computed(() => starting.complete(draft().settings));

								return (
									<NewSession
										draft={draft()}
										choices={newSessionChoices(sessions, {
											settings: settings(),
											onChange: changeSettings,
											onNewProject: () => void createProject(),
										})}
										autoFocus={navigation.focusesComposer()}
										inputRef={(input) => (composerInput = input)}
										sendDisabled={!sessions.hasMessages || settings().agent === undefined}
										// A change that comes after the first message would bring the draft back.
										onPromptChange={(prompt) =>
											drafts.newSession.update((current) => current && { ...current, prompt })
										}
										onSend={(text, fieldHeight) => {
											const { agent, ...chosen } = settings();

											if (agent !== undefined) start({ agent, ...chosen }, text, fieldHeight);
										}}
										onDiscard={() => void discardNewSession()}
										onLeave={navigation.hasSessionBehind() ? () => navigation.closeNewSession(true) : undefined}
									/>
								);
							}}
						</If>
					</>
				}
				hasViewPanel={hasViewPanel()}
				canShowViewPanel={canShowViewPanel()}
				viewPanelOpen={navigation.panelOpen()}
				onViewPanelOpenChange={(open) => {
					navigation.setPanelOpen(open);

					if (pointerPressed()) composerInput?.focus();
				}}
				onFocusIn={(part) => (keyboardPart = part)}
				viewPanelTitle={
					<ViewTabs
						ref={(tabs) => (viewTabs = tabs)}
						tabs={navigation.panel()?.tabs ?? []}
						selected={navigation.panel()?.selected}
						views={viewRegistry.entries()}
						onOpen={openView}
						onSelect={navigation.selectTab}
						onClose={(tab) => {
							navigation.closeTab(tab);

							// The panel closes with its last tab.
							if (pointerPressed() && !navigation.panelOpen()) composerInput?.focus();
						}}
					/>
				}
				viewPanel={
					<Each of={navigation.panels()} key={(panel) => panel.session}>
						{(panel) => (
							<If when={sessions.find(panel().session)}>
								{(owner) => (
									<ViewPanel
										session={owner()}
										panel={panel()}
										shown={panel().session === navigation.session()}
										views={viewRegistry.entries()}
										onOpen={openView}
									/>
								)}
							</If>
						)}
					</Each>
				}
			/>
			<CommandCenter sessions={sessions.all()} selected={navigation.session()} onSelect={openSession} />
			<Settings
				open={navigation.settingsOpen()}
				page={navigation.settingsPage()}
				preferences={properties.preferences}
				onPageChange={navigation.showSettingsPage}
				onClose={navigation.closeSettings}
			/>
		</>
	);
}
