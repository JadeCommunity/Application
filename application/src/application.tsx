import type { Background } from "./background";
import type { FamilyTools } from "./components/family/context";
import type { ViewTabsRef } from "./components/organisms/view-tabs";
import type { WindowPart } from "./components/templates/shell";
import type { PreferencesState } from "./preferences/state";
import type { SessionQueue } from "./sessions/queue";
import type { Session } from "./sessions/session";
import type { ImageView } from "./sessions/shown-images";
import type { SessionSource } from "./sessions/source";
import type { NewSessionSettings } from "./sessions/starting";
import type { Reading } from "./sessions/transcript";
import type { SessionView } from "./views/registry";
import type { HostDraft } from "jade-client";
import type { Accessor, InputRef, Signal } from "nsh";

import { Banner } from "@jade/components/banner";
import {
	arrowUpIcon,
	circleStopIcon,
	cornerUpLeftIcon,
	panelLeftIcon,
	panelRightIcon,
	pencilIcon,
	playIcon,
	plusIcon,
	puzzleIcon,
	settingsIcon,
	xIcon,
} from "@jade/icons";
import { batch, computed, effect, inputModality, keymap, platform, signal, untracked, windowSize } from "nsh";
import { currentWindow } from "nsh/desktop";
import { t } from "nsh/i18n";

import { commandKeys, registerCommands } from "./commands/registry";
import { NoSession } from "./components/atoms/no-session";
import { conversationWidth } from "./components/conversation-width";
import { FamilyToolsContext, WayContext } from "./components/family/context";
import { familyView } from "./components/family/family-panel";
import { ContextRing } from "./components/molecules/context-ring";
import { HostBanner } from "./components/molecules/host-banner";
import { HostProblem } from "./components/molecules/host-problem";
import { SessionPath } from "./components/molecules/session-path";
import { CommandCenter } from "./components/organisms/command-center";
import { Conversation } from "./components/organisms/conversation";
import { ImageViewer } from "./components/organisms/image-viewer";
import { NewSession } from "./components/organisms/new-session";
import { SessionList } from "./components/organisms/session-list";
import { Settings } from "./components/organisms/settings";
import { ViewPanel } from "./components/organisms/view-panel";
import { ViewTabs } from "./components/organisms/view-tabs";
import { SETTLING_ICONS } from "./components/settling-icons";
import { Shell } from "./components/templates/shell";
import { BOTH_SIDES_WIDTH } from "./components/templates/shell/widths";
import { confirmDiscard } from "./discard-question";
import { PROMPT_LIMIT } from "./links/route";
import { createLinks } from "./links/state";
import { createNavigation } from "./navigation/state";
import { holdsWords } from "./search";
import { createActions } from "./sessions/actions";
import { agentIdentifier } from "./sessions/agents";
import { newSessionChoices, sessionChoices } from "./sessions/choices";
import { createDraftRows } from "./sessions/draft-rows";
import { createDrafts } from "./sessions/drafts";
import { explainFailure, isAboutQueue } from "./sessions/failures";
import { costOf, familyOf, liveOf, readFamilies, sizeOf, withFamilies } from "./sessions/family";
import { formatCount } from "./sessions/format";
import { groupSessions } from "./sessions/groups";
import { createComposerImages } from "./sessions/images";
import { createQueue } from "./sessions/queue";
import { createRequests, joinRequests } from "./sessions/requests";
import { settlingName, settlingOf } from "./sessions/session";
import { createSessions, sessionText } from "./sessions/state";
import { createReading } from "./sessions/transcript";
import { PLUGINS_PAGE } from "./settings/plugins";
import { viewRegistry } from "./views/registry";

type ApplicationProperties = {
	/** The name of the profile that the sessions belong to. */
	profile: string;

	/** Where the sessions come from. */
	sessions: SessionSource;

	/** What the person did not send before the application closed. */
	drafts?: readonly HostDraft[];

	preferences: PreferencesState;

	/** Calls `open` with each link that opens the application, the one that started it included. */
	listenToLinks: (open: (link: string) => void) => void;

	/** What goes on while the window is closed. Without it, as in a test of the window alone, nothing does. */
	background?: Background;
};

/** The sessions, listed in the sidebar of the shell, and the open one in its panel, with its views beside it. */
export function Application(properties: ApplicationProperties) {
	const { preferences, change: changePreferences } = properties.preferences;
	const sessions = createSessions(properties.sessions, {
		last: () => preferences().lastModel,
		keep: (lastModel) => changePreferences({ lastModel }),
	});

	const { host, starting } = sessions;
	const drafts = createDrafts(properties.sessions, properties.drafts);
	const draftRows = createDraftRows(drafts, starting);
	const requestsOf = createRequests(sessions, drafts);
	const readings = new Map<string, Reading>();
	const way = WayContext();

	/** The panel is a place for the sessions of the open one in one way alone, and keeps its tab for them in the others. */
	const usesPanel = () => way() === "panel";
	const isFamilyView = (view: string) => view === familyView.identifier;
	const shownViews = computed(() =>
		viewRegistry.entries().filter(({ identifier }) => usesPanel() || !isFamilyView(identifier)),
	);
	const holdsMore = (tabs: readonly { view: string }[]) => usesPanel() || tabs.some(({ view }) => !isFamilyView(view));

	const navigation = createNavigation({
		views: () => shownViews(),
		narrow: () => hasViewPanel() && windowSize().width < BOTH_SIDES_WIDTH,
		onOpen: (session, newSession) => prepareOpened(session, newSession),
	});

	const actions = createActions(sessions, drafts, navigation);
	const imagesOf = createComposerImages({ ...sessions, pickImages: actions.pickImages }, drafts);

	/** The images that the person looks at large. */
	const imageView = signal<ImageView>();
	const links = createLinks(sessions, drafts, navigation, () => confirmDiscard("link"));

	/** Whether the list has a row for what is open, with the search as it is. */
	const isFound = (session: string | undefined, newSession: string | undefined) =>
		newSession === undefined
			? withFamilies(sessions.found(), sessions.all()).some(({ identifier }) => identifier === session)
			: draftRows().some((row) => row.identifier === newSession && holdsWords(sessionText(row), sessions.search()));

	/** Does what goes with an opening: the host follows the session, and the list can show its row. */
	const prepareOpened = (session: string | undefined, newSession: string | undefined) => {
		// The person left a new session, so an empty one has nothing to come back for.
		drafts.forgetEmpty(newSession);

		// The session behind a new one stays open, to be there at once when the person goes back to it.
		if (session !== undefined) sessions.open(session);

		// The group of a settled one opens too. The person can fold it again.
		if (sessions.find(session)?.state === "settled") navigation.setSettledOpen(true);

		if ((session ?? newSession) !== undefined && !isFound(session, newSession)) sessions.search.set("");
	};

	sessions.onGone(drafts.forgetGone);

	const session = computed(() => sessions.find(navigation.session()));

	// The host tells what waits together with the rest of the session, so an answer to anything else has nowhere to go.
	effect(() => {
		const opened = navigation.session();

		if (opened === undefined) return;

		const { status, waiting } = sessions.opened(opened);

		if (status === "ready")
			untracked(() =>
				drafts.keepAnswers(
					opened,
					waiting.map(({ identifier }) => identifier),
				),
			);
	});

	/** What the person did to the transcript of a session. */
	const readingOf = (identifier: string) => {
		const reading = readings.get(identifier) ?? createReading();
		readings.set(identifier, reading);

		return reading;
	};

	/** The sessions of the list. A new one has its row among the drafts until its first message is there. */
	const listed = computed(() => {
		const becoming = actions.becoming();

		return withFamilies(sessions.found(), sessions.all()).filter(({ identifier }) => !becoming.has(identifier));
	});

	const newSession = computed(() => drafts.findNewSession(navigation.newSession()));

	const canShowViewPanel = computed(() => {
		const panel = navigation.panel();

		return panel !== undefined && (shownViews().length > 0 || holdsMore(panel.tabs));
	});

	const showsPanel = computed(() => {
		const { tabs } = navigation.panel() ?? { tabs: [] };

		// Without a tab the panel lists what it can open.
		return navigation.panelOpen() && (tabs.length === 0 ? shownViews().length > 0 : holdsMore(tabs));
	});

	// The views of every session stay drawn in it, also while none of those sessions is open.
	const hasViewPanel = computed(
		() =>
			shownViews().length > 0 || navigation.panels().some((panel) => panel.tabs.length > 0 && holdsMore(panel.tabs)),
	);

	/** The input of the composer that shows. */
	let composerInput: InputRef | undefined;

	/** The queue of the conversation that shows. */
	let openQueue: Accessor<SessionQueue> | undefined;

	const window = currentWindow();

	properties.listenToLinks((link) => {
		// What a link opens shows here, and the window of the settings may be in front.
		window.focus();

		// It can name a session of a host that has not answered yet.
		sessions.whenLoaded(() => links.open(link));
	});

	const canStartSession = () => sessions.isLoaded();

	/**
	 * Closes the window for the person. It only hides, so that the sessions, the drafts and the tabs in it are as they were
	 * when it comes back, and the application goes on in the tray (D-0051).
	 */
	const closeWindow = () => {
		navigation.closeSettings();
		window.hide();
	};

	if (platform.desktop) {
		window.set({ closeOnPress: false });
		window.on("closePress", closeWindow);
	}

	/** What did not happen last. The queue says over the composer what is about it. */
	const bannerFailure = () => {
		const last = actions.failure();

		return last && !isAboutQueue(last) ? last : undefined;
	};

	const queueProblem = () => {
		const last = actions.failure();

		return last && isAboutQueue(last) ? explainFailure(last) : undefined;
	};

	/** The host takes nothing while it is away. The person goes on writing, and only sending waits (D-0140). */
	const isAway = () => host !== undefined && host.state().kind !== "connected";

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
		if (sessions.isLoaded()) return t("noSession.text");

		return host?.notice()?.kind === "connecting" ? t("host.connecting") : "";
	};

	// The composer takes the caret as it shows, or here when it shows already.
	const openSession = (identifier: string) => {
		navigation.openSession(identifier, true);
		composerInput?.focus();
	};

	properties.background?.listenToSessions((identifier) => {
		// It can be of a host that has not answered yet, and gone by the time that it does.
		sessions.whenLoaded(() => {
			if (!sessions.find(identifier)) return;

			// The large image would cover what the agent asks.
			imageView.set(undefined);
			openSession(identifier);
		});
	});

	const isFocused = computed(() => window.state()?.focused === true);

	effect(() => {
		const opened = navigation.session();

		if (opened !== undefined && isFocused()) untracked(() => properties.background?.see(opened));
	});

	const openNewSession = (identifier: string) => {
		navigation.openNewSession(identifier, true);
		composerInput?.focus();
	};

	// A press of the pointer on a button takes the caret out of the composer and gives it to nothing, so what the press did
	// gives it back. The keyboard stays on the button that it pressed.
	const pointerPressed = () => inputModality() === "pointer";

	const returnCaret = () => {
		if (pointerPressed()) composerInput?.focus();
	};

	const closeImages = () => {
		// The keyboard goes back to the image that it opened by itself.
		const wasPointer = pointerPressed();

		imageView.set(undefined);

		if (wasPointer) composerInput?.focus();
	};

	/** Says why nothing was copied or saved over the conversation, which the large image would cover. */
	const closeOnFailure = () => {
		if (actions.failure()) closeImages();
	};

	const openSettings = (page?: string) => {
		// The composer has the caret when the window of the settings closes.
		returnCaret();

		navigation.openSettings(page);
	};

	/** Begins a new session, in the project of the open one or in the last one used. An empty one that is open stays. */
	const showNewSession = () => {
		const open = newSession();

		if (open && open.linkPrompt === undefined && !drafts.has(open.identifier)) return openNewSession(open.identifier);

		const project = open ? open.settings.project : starting.projectAfter(session());
		const settings = starting.complete({ project });

		openNewSession(drafts.begin({ settings, projectName: starting.describe(settings).project }));
	};

	/**
	 * Opens something when nothing is open, because a desktop has room for a session beside the list: the first session of
	 * the list, or the last draft, or a new session.
	 */
	const showAnything = (focusComposer = false) => {
		if (session() || newSession()) return;

		const [firstGroup] = groupSessions(sessions.all());

		if (firstGroup) return navigation.openSession(firstGroup.sessions[0].identifier, focusComposer);

		const draft = drafts.newSessions().find(({ isDeleted }) => !isDeleted);

		if (draft) return openNewSession(draft.identifier);

		if (canStartSession()) showNewSession();
	};

	// The person may have opened something else by the time that a host gives its sessions.
	sessions.whenLoaded(() => showAnything());

	const refreshAgents = () => ({
		isRunning: actions.isRefreshingAgents(),
		run: () => void actions.refreshAgents(),
	});

	const changeSettings = (identifier: string, settings: NewSessionSettings) =>
		drafts.changeSettings(identifier, settings, starting.describe(settings).project);

	const createProject = async (identifier: string) => {
		const project = await actions.createProject();
		const settings = drafts.findNewSession(identifier)?.settings;

		if (project && settings) changeSettings(identifier, { ...settings, project: project.identifier });
	};

	const discardNewSession = async (identifier: string) => {
		await links.discard(identifier);
		showAnything(true);
	};

	/** Takes a draft out of the way, which its row brings back. What was behind an open one shows. */
	const deleteDraft = (identifier: string) => {
		const isOpen = navigation.newSession() === identifier;
		const focusComposer = pointerPressed();

		batch(() => {
			drafts.delete(identifier);

			if (!isOpen) return;

			navigation.closeNewSession(focusComposer);
			showAnything(focusComposer);
		});

		if (!isOpen && focusComposer) composerInput?.focus();
	};

	const families = computed(() => readFamilies(sessions.all()));

	/** The lists that the person folded, the cards that they opened, and where they opened the finished sessions. */
	const foldedLists = signal<ReadonlySet<string>>(new Set());
	const openCards = signal<ReadonlySet<string>>(new Set());
	const openFinished = signal<ReadonlySet<string>>(new Set());
	const besides = signal<ReadonlyMap<string, string>>(new Map());

	const put = (into: Signal<ReadonlySet<string>>, session: string, isIn: boolean) =>
		into.update((held) => new Set(isIn ? [...held, session] : [...held].filter((other) => other !== session)));

	const parentOf = (one: Session | undefined) => sessions.find(one?.started?.by);

	const stopAll = (parent: string) => {
		for (const { identifier } of liveOf(familyOf(families(), parent))) actions.stopOf(identifier)?.();

		actions.stopOf(parent)?.();
	};

	const stopAllOf = (parent: string) => {
		const { length } = liveOf(familyOf(families(), parent));

		return length === 0 ? undefined : { count: length, run: () => stopAll(parent) };
	};

	/** What the composer of a session shows: what it asks, and there also what those that it started ask. */
	const shownRequestsOf = (session: string) => {
		if (way() !== "composer") return requestsOf(session);

		return joinRequests(
			requestsOf(session),
			familyOf(families(), session).waiting.map((asker) => ({ asker, requests: requestsOf(asker.identifier) })),
		);
	};

	/** What waits in the open session, while no new one is in front of it. */
	const waiting = computed(() =>
		session() && !newSession() ? sessions.opened(session()?.identifier ?? "").queue : undefined,
	);

	const hasWaiting = () => (waiting()?.prompts.length ?? 0) > 0;

	/**
	 * Runs a command of the queue. The composer has the caret at once, as after a press on the queue itself, because a host
	 * can answer long after the person went on somewhere else.
	 */
	const useQueue = (act: (queue: SessionQueue) => void) => {
		if (!openQueue) return;

		act(openQueue());
		composerInput?.focus();
	};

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

	// The command center lists the commands in this order, so the main action of the window comes first.
	registerCommands([
		{
			identifier: "session.new",
			icon: plusIcon,
			label: () => t("sessionList.newSession"),
			words: () => t("sessionList.words"),
			shortcut: "mod+n",
			available: canStartSession,
			run: showNewSession,
		},
		{
			identifier: "session.settle",
			get icon() {
				return SETTLING_ICONS[settlingName(session())];
			},
			// Without one to settle, or while the host is away, it says what cannot be done.
			label: () => t(`session.${settlingName(session())}`),
			words: () => t("session.words"),
			available: () => settlingOf(session()) !== undefined,
			run: () => {
				const open = session();
				const settling = settlingOf(open);

				if (open && settling) void actions.changeSettling(open.identifier, settling);
			},
		},
		{
			identifier: "session.parent",
			icon: cornerUpLeftIcon,
			label: () => t("family.parentCommand"),
			words: () => t("family.parentWords"),
			shortcut: "mod+[",
			binding: { when: "always" },
			exists: () => parentOf(session()) !== undefined,
			run: () => {
				const parent = parentOf(session());

				if (parent) openSession(parent.identifier);
			},
		},
		{
			identifier: "session.stopAll",
			icon: circleStopIcon,
			label: () => t("family.stopAllCommand"),
			words: () => t("family.stopAllWords"),
			exists: () => stopAllOf(session()?.identifier ?? "") !== undefined,
			run: () => stopAllOf(session()?.identifier ?? "")?.run(),
		},
		{
			identifier: "queue.continue",
			icon: playIcon,
			label: () => t("queue.commands.continue"),
			words: () => t("queue.commands.words"),
			exists: () => waiting()?.paused !== undefined,
			available: () => !isAway(),
			run: () => useQueue((queue) => void queue.goOn()),
		},
		{
			identifier: "queue.sendNext",
			icon: arrowUpIcon,
			label: () => t("queue.commands.sendNext"),
			words: () => t("queue.commands.words"),
			exists: hasWaiting,
			available: () => !isAway(),
			run: () => useQueue((queue) => void queue.sendNow(queue.prompts[0].identifier)),
		},
		{
			identifier: "queue.changeLast",
			icon: pencilIcon,
			label: () => t("queue.commands.changeLast"),
			words: () => t("queue.commands.words"),
			exists: hasWaiting,
			// It can ask first, and then the caret is for the message.
			run: () =>
				useQueue((queue) => {
					const last = queue.prompts[queue.prompts.length - 1];

					void queue.change(last.identifier).then(() => composerInput?.focus());
				}),
		},
		{
			identifier: "sidebar.toggle",
			icon: panelLeftIcon,
			label: () => t(navigation.sidebarOpen() ? "sidebar.hide" : "sidebar.show"),
			words: () => t("sidebar.words"),
			shortcut: "mod+b",
			run: () => navigation.setSidebarOpen(!navigation.sidebarOpen()),
		},
		{
			identifier: "settings.open",
			icon: settingsIcon,
			label: () => t("settings.open"),
			words: () => t("settings.words"),
			shortcut: "mod+,",
			run: () => navigation.openSettings(),
		},
		{
			identifier: "settings.plugins",
			icon: puzzleIcon,
			label: () => t("settings.plugins.open"),
			words: () => t("settings.plugins.words"),
			run: () => navigation.openSettings(PLUGINS_PAGE),
		},
		{
			identifier: "viewPanel.toggle",
			icon: panelRightIcon,
			label: () => t(navigation.panelOpen() ? "viewPanel.hide" : "viewPanel.show"),
			words: () => t("viewPanel.words"),
			shortcut: "mod+alt+b",
			exists: canShowViewPanel,
			run: () => navigation.setPanelOpen(!navigation.panelOpen()),
		},
		{
			identifier: "viewPanel.closeTab",
			icon: xIcon,
			label: () => t("viewPanel.closeTab"),
			shortcut: "mod+w",
			exists: showsTab,
			run: closeTab,
		},
	]);

	// Without a tab, macOS closes the window with Command+W by itself. It also does it for the repeats of a held one, which
	// may have just closed the last tab, and a binding hears only a new press.
	if (platform.os === "macos") keymap.bind("mod+w", closeWindow);

	const openView = (view: SessionView) => {
		navigation.openView(view);

		// What the keyboard pressed can go as the view opens, such as an item of a menu.
		if (inputModality() === "keyboard") viewTabs?.focus();
	};

	const drawConversation = (shown: Accessor<Session>, isBeside = false) => {
		const { identifier } = shown();
		const choices = computed(() =>
			sessionChoices(sessions, {
				session: shown(),
				agent: agentIdentifier(shown().agent),
				onUse: starting.remember,
				onChoose: (option, value) => void actions.chooseOption(identifier, option, value),
			}),
		);
		const images = imagesOf(identifier, () => choices().model?.images);
		const queue = createQueue(
			{
				source: sessions,
				drafts,
				images,
				actions,
				confirmDiscard: () => confirmDiscard("change"),
			},
			identifier,
			() => choices().model?.images,
		);

		if (!isBeside) openQueue = queue;

		return (
			<Conversation
				session={shown()}
				opened={sessions.opened(shown().identifier)}
				startedFrom={isBeside ? undefined : navigation.startedFrom()}
				reading={readingOf(shown().identifier)}
				draft={drafts.read(shown().identifier)}
				autoFocus={isBeside || navigation.focusesComposer()}
				isBeside={isBeside}
				inputRef={(input) => {
					if (!isBeside) composerInput = input;
				}}
				onDraftChange={(text) => drafts.write(shown().identifier, text)}
				choices={choices()}
				images={images()}
				readImage={(image) => sessions.readImage(identifier, image)}
				onOpenImages={(shownImages, index) => imageView.set({ session: identifier, images: shownImages, index })}
				onCopyImage={(file) => void actions.copyImage(file)}
				onSaveImage={(file, name) => void actions.saveImage(file, name)}
				requests={shownRequestsOf(shown().identifier)}
				queue={queue()}
				queueProblem={queueProblem()}
				onCloseQueueProblem={actions.closeFailure}
				refreshAgents={{
					...refreshAgents(),
					run: () => {
						void actions.refreshAgents();
						returnCaret();
					},
				}}
				isSending={actions.isSending(shown().identifier)}
				sendDisabled={isAway()}
				onSend={(text) => void actions.send(shown().identifier, text)}
				onStop={actions.stopOf(shown().identifier)}
				stopAll={stopAllOf(shown().identifier)}
			/>
		);
	};

	const parentPathOf = (one: Session) => {
		const parent = parentOf(one);

		return (
			parent && { title: parent.title, keys: commandKeys("session.parent"), open: () => openSession(parent.identifier) }
		);
	};

	const startedOf = (parent: string) => {
		const family = familyOf(families(), parent);

		return sizeOf(family) === 0 ? undefined : { count: sizeOf(family), cost: costOf(family) };
	};

	const familyTools: FamilyTools = {
		way,
		families,
		find: sessions.find,
		isListOpen: (parent) => !foldedLists().has(parent),
		setListOpen: (parent, open) => put(foldedLists, parent, !open),
		isCardOpen: (parent) => openCards().has(parent),
		setCardOpen: (parent, open) => put(openCards, parent, open),
		isFinishedOpen: (parent) => openFinished().has(parent),
		setFinishedOpen: (parent, open) => put(openFinished, parent, open),
		beside: (parent) => besides().get(parent),
		showBeside: (parent, shown) =>
			besides.update(
				(held) =>
					new Map(
						[...held, ...(shown === undefined ? [] : [[parent, shown] as const])].filter(
							([other]) => shown !== undefined || other !== parent,
						),
					),
			),
		open: openSession,
		stop: (started) => actions.stopOf(started)?.(),
		stopAll,
		requestsOf,
		costOf: (one) => sessions.opened(one).usage.cost?.amount ?? 0,
		draw: (started) => drawConversation(() => sessions.find(started.identifier) ?? started, true),
	};

	const shownPanels = new Set<string>();

	// The panel shows by itself the first time that a session has started others. The person can close it.
	effect(() => {
		const opened = navigation.session();

		if (!usesPanel() || opened === undefined || !families().has(opened) || shownPanels.has(opened)) return;

		shownPanels.add(opened);
		queueMicrotask(() => navigation.openView(familyView));
	});

	return (
		<FamilyToolsContext.Provider value={familyTools}>
			<Shell
				sidebarOpen={navigation.sidebarOpen()}
				onSidebarOpenChange={(open) => {
					navigation.setSidebarOpen(open);

					returnCaret();
				}}
				sidebarTitle={properties.profile}
				sidebar={
					<SessionList
						sessions={listed()}
						loaded={sessions.isLoaded()}
						selected={navigation.session()}
						search={sessions.search()}
						onSearch={(text) => sessions.search.set(text)}
						onSelect={openSession}
						hasDraft={drafts.has}
						drafts={draftRows()}
						openDraft={navigation.newSession()}
						isStarting={actions.isStarting}
						onSelectDraft={(identifier) => {
							drafts.restore(identifier);
							openNewSession(identifier);
						}}
						onDeleteDraft={deleteDraft}
						onRestoreDraft={(identifier) => {
							drafts.restore(identifier);

							returnCaret();
						}}
						onForgetDeleted={drafts.forgetDeleted}
						settledOpen={navigation.settledOpen()}
						onSettledOpenChange={(open) => {
							navigation.setSettledOpen(open);

							returnCaret();
						}}
						onSettling={(identifier, settling) => {
							void actions.changeSettling(identifier, settling);

							returnCaret();
						}}
						onOpenSettings={() => openSettings()}
						canStartSession={canStartSession()}
						onNewSession={showNewSession}
					/>
				}
				panelTitle={
					<If
						when={newSession()}
						else={
							<If when={session()}>
								{(open) => (
									<>
										<SessionPath project={open().project} title={open().title} startedBy={parentPathOf(open())} />
										{/* Each session has its own ring, so that it moves only as its own context changes. */}
										<Each of={[open().identifier]} key={(identifier) => identifier}>
											{(identifier) => (
												<ContextRing usage={sessions.opened(identifier()).usage} started={startedOf(identifier())} />
											)}
										</Each>
									</>
								)}
							</If>
						}
					>
						{(open) => (
							<SessionPath
								project={starting.describe(open().settings, open().projectName).project}
								title={t("newSession.title")}
							/>
						)}
					</If>
				}
				panel={
					<>
						<If when={hasHostBanner() ? host : undefined}>
							{(link) => <HostBanner host={link()} onAct={returnCaret} />}
						</If>
						<If when={!sessions.drafts.isSaved()}>
							<Banner attention text={t("drafts.notSaved")} surfaceClass={conversationWidth} />
						</If>
						<If when={bannerFailure()}>
							{(last) => (
								<Banner
									attention
									text={explainFailure(last())}
									close={{
										label: t("failures.close"),
										onPress: () => {
											actions.closeFailure();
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
										<If
											when={hostProblem()}
											else={
												<NoSession
													text={emptyPanelText()}
													action={
														canStartSession()
															? { label: t("sessionList.newSession"), onPress: showNewSession }
															: undefined
													}
												/>
											}
										>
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
											{(shown) => drawConversation(shown)}
										</Each>
									)}
								</If>
							}
						>
							{(draft) => (
								// Each has its own composer, as the sessions do.
								<Each of={[draft()]} key={(shown) => shown.identifier}>
									{(shown) => {
										const { identifier } = shown();
										const settings = computed(() => starting.complete(shown().settings));
										const choices = computed(() =>
											newSessionChoices(sessions, {
												settings: settings(),
												onChange: (changed) => changeSettings(identifier, changed),
												onNewProject: () => void createProject(identifier),
												refresh: refreshAgents(),
											}),
										);
										const images = imagesOf(identifier, () => choices().model?.images);

										return (
											<NewSession
												draft={shown()}
												prompt={drafts.read(identifier)}
												choices={choices()}
												images={images()}
												onOpenImages={(shownImages, index) =>
													imageView.set({ session: identifier, images: shownImages, index })
												}
												agents={sessions.areAgentsLoaded() ? sessions.agents() : undefined}
												refreshAgents={refreshAgents()}
												onOpenPlugins={() => openSettings(PLUGINS_PAGE)}
												autoFocus={navigation.focusesComposer()}
												inputRef={(input) => (composerInput = input)}
												isStarting={actions.isStarting(identifier)}
												sendDisabled={isAway() || settings().agent === undefined}
												onPromptChange={(prompt) => {
													// A change that comes after the first message would bring the draft back.
													if (drafts.findNewSession(identifier)) drafts.write(identifier, prompt);
												}}
												onSend={(text) => {
													const { agent, ...chosen } = settings();

													if (agent !== undefined) void actions.start(identifier, { agent, ...chosen }, text);
												}}
												onDiscard={() => void discardNewSession(identifier)}
												onLeave={navigation.hasSessionBehind() ? () => navigation.closeNewSession(true) : undefined}
											/>
										);
									}}
								</Each>
							)}
						</If>
					</>
				}
				hasViewPanel={hasViewPanel()}
				canShowViewPanel={canShowViewPanel()}
				viewPanelOpen={showsPanel()}
				onViewPanelOpenChange={(open) => {
					navigation.setPanelOpen(open);

					returnCaret();
				}}
				onFocusIn={(part) => (keyboardPart = part)}
				viewPanelTitle={
					<ViewTabs
						ref={(tabs) => (viewTabs = tabs)}
						tabs={navigation.panel()?.tabs ?? []}
						selected={navigation.panel()?.selected}
						views={shownViews()}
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
										views={shownViews()}
										onOpen={openView}
									/>
								)}
							</If>
						)}
					</Each>
				}
			/>
			<ImageViewer
				view={imageView()}
				read={(owner, image) => sessions.readImage(owner, image)}
				isAway={isAway}
				onMove={(index) => imageView.update((view) => view && { ...view, index })}
				onClose={closeImages}
				onCopy={async (file) => {
					await actions.copyImage(file);
					closeOnFailure();

					return actions.failure() === undefined;
				}}
				onSave={(file, name) => void actions.saveImage(file, name).then(closeOnFailure)}
			/>
			<CommandCenter sessions={sessions.all()} selected={navigation.session()} onSelect={openSession} />
			<Settings
				open={navigation.settingsOpen()}
				page={navigation.settingsPage()}
				preferences={properties.preferences}
				sessions={sessions}
				access={platform.desktop ? properties.background?.access : undefined}
				onPageChange={navigation.showSettingsPage}
				onPage={navigation.onSettingsPage}
				onClose={navigation.closeSettings}
			/>
		</FamilyToolsContext.Provider>
	);
}
