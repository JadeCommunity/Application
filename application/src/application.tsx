import type { Background } from "./background";
import type { ComposerComments } from "./components/molecules/draft-comments";
import type { EmptyStateProperties } from "./components/molecules/empty-state";
import type { ViewTabsRef } from "./components/organisms/view-tabs";
import type { StartedTools } from "./components/started-tools";
import type { PanelPage } from "./components/templates/phone-shell";
import type { WindowPart } from "./components/templates/shell";
import type { SettingsTools, WindowInFront } from "./menu/application-menu";
import type { Direction } from "./navigation/history";
import type { PreferencesState } from "./preferences/state";
import type { SessionQueue } from "./sessions/queue";
import type { Session } from "./sessions/session";
import type { ImageView } from "./sessions/shown-images";
import type { SessionSource } from "./sessions/source";
import type { NewSessionSettings } from "./sessions/starting";
import type { Reading } from "./sessions/transcript";
import type { SessionView } from "./views/registry";
import type { HostDraft } from "jade-client";
import type { Accessor, HeaderItem, InputRef } from "nsh";
import type { MenuItem } from "nsh/desktop";

import { Banner } from "@jade/components/banner";
import {
	arrowUpIcon,
	circleStopIcon,
	folderPlusIcon,
	foldersIcon,
	messageSquareIcon,
	panelLeftIcon,
	panelRightIcon,
	pencilIcon,
	playIcon,
	plusIcon,
	puzzleIcon,
	searchIcon,
	settingsIcon,
	trash2Icon,
	xIcon,
} from "@jade/icons";
import {
	announce,
	batch,
	cleanup,
	computed,
	effect,
	horizontalSizeClass,
	inputModality,
	keymap,
	platform,
	signal,
	untracked,
	windowSize,
} from "nsh";
import { createNavStack } from "nsh/base";
import { currentWindow, focusedWindow, Menu } from "nsh/desktop";
import { t } from "nsh/i18n";

import { createLineComments, pathWithin } from "./changes/comments";
import { createCommandCenter } from "./commands/center";
import { registerCommands } from "./commands/registry";
import { ContrastReader } from "./components/atoms/contrast-reader";
import { conversationWidth } from "./components/conversation-width";
import { HAS_SYSTEM_BUTTONS } from "./components/header-items";
import { BranchMark } from "./components/molecules/branch-mark";
import { ContextRing } from "./components/molecules/context-ring";
import { contextItem, ContextSheet } from "./components/molecules/context-sheet";
import { EmptyPage } from "./components/molecules/empty-state";
import { hostState } from "./components/molecules/empty-state/host";
import { HostBanner } from "./components/molecules/host-banner";
import { HostProblem } from "./components/molecules/host-problem";
import { HostStatus } from "./components/molecules/host-status";
import { SessionPath } from "./components/molecules/session-path";
import { TitleMenu } from "./components/molecules/title-menu";
import { CommandCenter } from "./components/organisms/command-center";
import { Conversation } from "./components/organisms/conversation";
import { ImagePages } from "./components/organisms/image-pages";
import { ImageViewer } from "./components/organisms/image-viewer";
import { NewSession } from "./components/organisms/new-session";
import { SessionList } from "./components/organisms/session-list";
import { Settings } from "./components/organisms/settings";
import { ViewPanel } from "./components/organisms/view-panel";
import { ViewSheet } from "./components/organisms/view-sheet";
import { ViewTabs } from "./components/organisms/view-tabs";
import { OtherSessionsContext } from "./components/other-sessions";
import { SETTLING_ICONS } from "./components/settling-icons";
import { StartedToolsContext } from "./components/started-tools";
import { PhoneShell } from "./components/templates/phone-shell";
import { Shell } from "./components/templates/shell";
import { BOTH_SIDES_WIDTH } from "./components/templates/shell/widths";
import { confirmDiscard } from "./discard-question";
import { PROMPT_LIMIT } from "./links/route";
import { createLinks } from "./links/state";
import { showApplicationMenu } from "./menu/application-menu";
import { registerHistoryCommands } from "./navigation/history-commands";
import { createNavigation } from "./navigation/state";
import { findPluginOff } from "./plugins/switching";
import { holdsWords } from "./search";
import { createActions } from "./sessions/actions";
import { agentIdentifier } from "./sessions/agents";
import { newSessionChoices, sessionChoices } from "./sessions/choices";
import { createDraftRows } from "./sessions/draft-rows";
import { createDrafts } from "./sessions/drafts";
import { explainFailure, isAboutQueue } from "./sessions/failures";
import { countLive, countStoppable, originsOf, readFamilies } from "./sessions/family";
import { formatCount } from "./sessions/format";
import { groupSessions } from "./sessions/groups";
import { createComposerImages } from "./sessions/images";
import { createModelShelf } from "./sessions/model-shelf";
import { createQueue } from "./sessions/queue";
import { createRequests } from "./sessions/requests";
import { settlingName, settlingOf } from "./sessions/session";
import { createSessionHistory } from "./sessions/session-history";
import { countStarted } from "./sessions/started";
import { isReady } from "./sessions/starting";
import { createSessions, lookOf, sessionText } from "./sessions/state";
import { createReading } from "./sessions/transcript";
import { PLUGINS_PAGE } from "./settings/plugins";
import { PROJECTS_PAGE } from "./settings/projects";
import { increaseContrast } from "./themes/apply";
import { createChangesView } from "./views/changes";
import { viewRegistry } from "./views/registry";
import { createStartedView } from "./views/started";

type ApplicationProperties = {
	/** What tells this copy of the application from the one that the person works in, which has none (D-0146). */
	copyName?: string;

	/** Where the sessions come from. */
	sessions: SessionSource;

	/** What the person did not send before the application closed. */
	drafts?: readonly HostDraft[];

	preferences: PreferencesState;

	/** Calls `open` with each link that opens the application, the one that started it included. */
	listenToLinks: (open: (link: string) => void) => void;

	/** What goes on while the window is closed. Without it, as in a test of the window alone, nothing does. */
	background?: Background;

	/** Shows the menu of the application on a Mac. Without it, as in a test of the window alone, that of the system stays. */
	showMenu?: (items: MenuItem[]) => void;
};

/** The sessions, listed in the sidebar of the shell, and the open one in its panel, with its views beside it. */
export function Application(properties: ApplicationProperties) {
	const { preferences, change: changePreferences } = properties.preferences;
	const sessions = createSessions(properties.sessions, {
		last: () => preferences().lastModel,
		keep: (lastModel) => changePreferences({ lastModel }),
	});

	const shelf = createModelShelf(preferences, changePreferences);
	const { host, starting } = sessions;
	const drafts = createDrafts(properties.sessions, properties.drafts);
	const comments = createLineComments(drafts);
	const draftRows = createDraftRows(drafts, starting);
	const history = createSessionHistory(sessions, drafts, draftRows);
	const requestsOf = createRequests(sessions, drafts);
	const readings = new Map<string, Reading>();
	const navigation = createNavigation({
		views: () => offeredViews(),
		narrow: () => windowSize().width < BOTH_SIDES_WIDTH,
		onOpen: (session, newSession) => prepareOpened(session, newSession),
	});

	const actions = createActions(sessions, drafts, navigation, (newSession, session) =>
		history.replace({ kind: "newSession", identifier: newSession }, { kind: "session", identifier: session }),
	);

	const imagesOf = createComposerImages({ ...sessions, pickImages: actions.pickImages }, drafts);

	/** Whether a phone shows what fills the context of the open session. */
	const isContextOpen = signal(false);

	/** The images that the person looks at large. */
	const imageView = signal<ImageView>();

	// A phone shows the images as a page over what is open, which the system can take away too.
	const panelPages = createNavStack<PanelPage>(["opened"]);

	const openImages = (view: ImageView) => {
		imageView.set(view);

		if (!platform.desktop) panelPages.push("images");
	};

	const takeImagesAway = () => {
		imageView.set(undefined);
		panelPages.popToRoot();
	};

	const moveImages = (index: number) => imageView.update((view) => view && { ...view, index });
	const links = createLinks(sessions, drafts, navigation, () => confirmDiscard("link"));

	/** Whether the list has a row for what is open, with the search as it is. */
	const isFound = (session: string | undefined, newSession: string | undefined) =>
		newSession === undefined
			? sessions.found().some(({ identifier }) => identifier === session)
			: draftRows().some((row) => row.identifier === newSession && holdsWords(sessionText(row), sessions.search()));

	/** Does what goes with an opening: the host follows the session, and the list can show its row. */
	const prepareOpened = (session: string | undefined, newSession: string | undefined) => {
		const identifier = newSession ?? session;

		if (identifier !== undefined)
			history.visit({ kind: newSession === undefined ? "session" : "newSession", identifier });

		// The person left a new session, so an empty one has nothing for the list. The history can bring it back.
		drafts.forgetEmpty(newSession);

		// The session behind a new one stays open, to be there at once when the person goes back to it.
		if (session !== undefined) sessions.open(session);

		// The group of a settled one opens too. The person can fold it again.
		if (sessions.find(session)?.state === "settled") navigation.setSettledOpen(true);

		if ((session ?? newSession) !== undefined && !isFound(session, newSession)) sessions.search.set("");
	};

	sessions.onGone(drafts.forgetGone);

	const session = computed(() => sessions.find(navigation.session()));

	/** The last session that was open, whose title says which one is gone. */
	const lastSession = computed<Session | undefined>((previous) => session() ?? previous);
	const families = computed(() => readFamilies(sessions.all()));

	/** The views that the open session can open. */
	const offeredViews = computed(() => {
		const shown = session();

		return viewRegistry.entries().filter(({ isFor }) => !isFor || (shown !== undefined && isFor(shown)));
	});

	const startedView = createStartedView(families);

	cleanup(viewRegistry.register(startedView));

	/** The views of the changes, by their plugin, with what takes each away. */
	const changesViews = new Map<string, { view: SessionView; unregister: () => void }>();

	// A plugin that is turned off takes its view along, and the tabs of it say so until it is back.
	sessions.changes.onPlugins((plugins) => {
		for (const [plugin, { unregister }] of changesViews)
			if (!plugins.includes(plugin)) {
				unregister();
				changesViews.delete(plugin);
			}

		for (const plugin of plugins)
			if (!changesViews.has(plugin)) {
				const view = createChangesView(plugin, sessions.changes, comments);

				changesViews.set(plugin, { view, unregister: viewRegistry.register(view) });
			}
	});

	cleanup(() => {
		for (const { unregister } of changesViews.values()) unregister();
	});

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

		return sessions.found().filter(({ identifier }) => !becoming.has(identifier));
	});

	const newSession = computed(() => drafts.findNewSession(navigation.newSession()));

	const canShowViewPanel = computed(() => navigation.panel() !== undefined);

	// The views of every session stay drawn in it, also while none of those sessions is open.
	const hasViewPanel = computed(
		() => offeredViews().length > 0 || navigation.panels().some((panel) => panel.tabs.length > 0),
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
	 * when it comes back, and the application goes on in the Dock (D-0159).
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

	/** Why nobody can write in a session, when its plugin is off. */
	const pluginOffOf = (shown: Session | undefined) => {
		const off = shown && findPluginOff(sessions, shown);

		return (
			off && {
				...off,
				isTurningOn: actions.isTurningOn(off.plugin),
				onTurnOn: () => void actions.turnOnPlugin(off.plugin),
			}
		);
	};

	/** The host takes what the person does with the queue of the open session. */
	const canUseQueue = () => !isAway() && pluginOffOf(session()) === undefined;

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

	/** What did not happen last, over the conversation or over the list. */
	const failureBanner = (surfaceClass?: string) => (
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
					surfaceClass={surfaceClass}
				/>
			)}
		</If>
	);

	/** What the list says where it has the whole screen, because the notices are on the page of a session. */
	const listNotice = () => (
		<If when={showsListAlone()}>
			<If when={host?.notice()}>
				{(notice) => (
					<HostStatus
						state={notice()}
						isAlone={sessions.all().length === 0 && draftRows().length === 0}
						trying={host?.state().kind === "connecting"}
						onTryAgain={() => host?.tryAgain()}
						onOpenLog={() => host?.openLog()}
					/>
				)}
			</If>
			{failureBanner()}
		</If>
	);

	/** Whether anything stands over the conversation. */
	const hasNotices = () =>
		hasHostBanner() || !sessions.drafts.isSaved() || bannerFailure() !== undefined || links.message() !== undefined;

	const hostActions = {
		get trying() {
			return host?.state().kind === "connecting";
		},
		onTryAgain: () => host?.tryAgain(),
		onOpenLog: () => host?.openLog(),
	};

	/** Why there is no conversation. Nothing says so before the sessions are there, or before the wait for them is long. */
	const emptyPanel = (): Omit<EmptyStateProperties, "place"> | undefined => {
		const notice = host?.notice();

		if (!sessions.isLoaded()) return notice && hostState(notice, hostActions);

		const startsSession = canStartSession()
			? [
					{
						name: "startSession",
						label: t("sessionList.newSession"),
						symbol: "plus",
						glyph: plusIcon,
						run: showNewSession,
					},
				]
			: [];

		const gone = navigation.session();

		if (gone !== undefined) {
			// The next place shows in a moment.
			if (actions.isDeleting(gone)) return undefined;

			const last = lastSession();

			return {
				glyph: trash2Icon,
				title:
					last?.identifier === gone
						? t("emptyState.deleted.title", { title: last.title })
						: t("emptyState.deleted.untitled"),
				text: t("emptyState.deleted.text"),
				actions: startsSession,
			};
		}

		return {
			glyph: messageSquareIcon,
			title: t("emptyState.noSession.title"),
			// The list says the rest while it has none.
			text: sessions.all().length > 0 ? t("emptyState.noSession.text") : undefined,
			actions: startsSession,
		};
	};

	// The composer takes the caret as it shows, or here when it shows already. On a phone the caret brings the keyboard, which
	// would cover half of what the person opened to read.
	const openSession = (identifier: string, focusComposer = platform.desktop) => {
		navigation.openSession(identifier, focusComposer);

		if (focusComposer) composerInput?.focus();
	};

	/** Goes up to a session that the open one comes from. The step forward then leads down again. */
	const openOrigin = (identifier: string) => {
		history.returnTo({ kind: "session", identifier });
		openSession(identifier);
	};

	properties.background?.listenToSessions((identifier) => {
		// It can be of a host that has not answered yet, and gone by the time that it does.
		sessions.whenLoaded(() => {
			if (!sessions.find(identifier)) return;

			// The large image would cover what the agent asks.
			takeImagesAway();
			openSession(identifier);
		});
	});

	const isFocused = computed(() => window.state()?.focused === true);

	effect(() => {
		const opened = navigation.session();

		if (opened !== undefined && isFocused()) untracked(() => properties.background?.see(opened));
	});

	/** Whether a new session waits for a text. The keyboard of a phone would cover what helps while no agent can start one. */
	const isForWriting = () => platform.desktop || !sessions.areAgentsLoaded() || sessions.agents().some(isReady);

	const openNewSession = (identifier: string, focusComposer = true) => {
		const takesCaret = focusComposer && isForWriting();

		navigation.openNewSession(identifier, takesCaret);

		if (takesCaret) composerInput?.focus();
	};

	// A press of the pointer on a button takes the caret out of the composer and gives it to nothing, so what the press did
	// gives it back. The keyboard stays on the button that it pressed.
	const pointerPressed = () => platform.desktop && inputModality() === "pointer";

	const returnCaret = () => {
		if (pointerPressed()) composerInput?.focus();
	};

	const closeImages = () => {
		// The keyboard goes back to the image that it opened by itself.
		const wasPointer = pointerPressed();

		takeImagesAway();

		if (wasPointer) composerInput?.focus();
	};

	/** Says why nothing was copied or saved over the conversation, which the large image would cover. */
	const closeOnFailure = () => {
		if (actions.failure()) closeImages();
	};

	/** What a person does with a large image, wherever it shows. */
	const imageActions = {
		read: (owner: string, image: string) => sessions.readImage(owner, image),
		isAway: () => isAway(),
		onCopy: async (file: string) => {
			await actions.copyImage(file);
			closeOnFailure();

			return actions.failure() === undefined;
		},
		onSave: (file: string, name: string) => void actions.saveImage(file, name).then(closeOnFailure),
	};

	/** Goes back or forward through what the window showed. */
	const takeStep = (direction: Direction, keepsKeyboard = false) => {
		// The large image is in front of what is open, so a step takes that away first.
		if (imageView()) return closeImages();

		const place = history.go(direction);

		if (place?.kind === "session") return openSession(place.identifier, !keepsKeyboard);

		if (!place) return;

		drafts.reopen(place.identifier);
		openNewSession(place.identifier, !keepsKeyboard);
	};

	const historySteps = { title: history.title, take: takeStep };

	/** Goes from a new session to the one behind it. */
	const leaveNewSession = () => {
		const behind = navigation.sessionBehind();

		if (behind !== undefined) history.returnTo({ kind: "session", identifier: behind });

		navigation.closeNewSession(true);
	};

	const openSettings = (page?: string) => {
		// The composer has the caret when the window of the settings closes.
		returnCaret();

		navigation.openSettings(page);
	};

	/**
	 * Begins a new session, in `chosen`, or in the project of the open one or the last one used. An empty one that is open
	 * stays, and goes to the chosen project.
	 */
	const beginSession = (chosen?: string) => {
		const open = newSession();

		if (open && open.linkPrompt === undefined && !drafts.has(open.identifier)) {
			if (chosen !== undefined) changeSettings(open.identifier, { ...open.settings, project: chosen });

			return openNewSession(open.identifier);
		}

		const project = chosen ?? (open ? open.settings.project : starting.projectAfter(session()));
		const settings = starting.complete({ project });

		openNewSession(drafts.begin({ settings, projectName: starting.describe(settings).project }));
	};

	const showNewSession = () => beginSession();

	/** Lets the person add a project, and begins a session in it. */
	const addProject = async () => {
		const project = await actions.createProject();

		if (project) beginSession(project.identifier);
	};

	/** Whether the list has the whole screen, as on a phone, which starts there. */
	const showsListAlone = () => !platform.desktop && horizontalSizeClass() === "compact";

	/**
	 * Opens something when nothing is open, because a desktop has room for a session beside the list: the first session of
	 * the list, or the last draft, or a new session.
	 */
	const showAnything = (focusComposer = false) => {
		if (session() || newSession() || showsListAlone()) return;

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

	/**
	 * Deletes a session with those under it, after a question. When the open one went, a desktop shows what it opens with
	 * when it starts, and a phone its list.
	 */
	const deleteSession = async (identifier: string) => {
		if (!(await actions.deleteSession(identifier))) return;

		announce(t("session.deleted"));

		const open = navigation.sessionBehind();

		if (open === undefined || sessions.find(open)) return;

		batch(() => {
			navigation.closeSession();
			showAnything(true);
		});
	};

	/** What waits in the open session, while no new one is in front of it. */
	const waiting = computed(() =>
		session() && !newSession() ? sessions.opened(session()?.identifier ?? "").queue : undefined,
	);

	const hasWaiting = () => (waiting()?.prompts.length ?? 0) > 0;

	/** Ends the turn of the open session, while it has one. */
	const stopTurn = () => {
		const open = session();

		return open && actions.stopOf(open.identifier);
	};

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

	/** The search of the sidebar. */
	let sessionSearch: InputRef | undefined;

	const searchSessions = () => {
		navigation.setSidebarOpen(true);

		// The sidebar takes the keyboard only once it shows.
		queueMicrotask(() => sessionSearch?.focus());
	};

	const commandCenter = createCommandCenter();
	let settingsTools: SettingsTools | undefined;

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
			menuLabel: () => t("menu.newSession"),
			shortcut: "mod+n",
			available: canStartSession,
			run: showNewSession,
		},
		{
			identifier: "project.add",
			icon: folderPlusIcon,
			label: () => t("project.add"),
			menuLabel: () => t("menu.addProject"),
			words: () => t("project.words"),
			available: () => canStartSession() && !isAway(),
			run: () => void addProject(),
		},
		{
			identifier: "session.settle",
			get icon() {
				return SETTLING_ICONS[settlingName(session())];
			},
			// Without one to settle, or while the host is away, it says what cannot be done.
			label: () => t(`session.${settlingName(session())}`),
			menuLabel: () => t(`menu.${settlingName(session())}`),
			words: () => t("session.words"),
			available: () => settlingOf(session()) !== undefined,
			run: () => {
				const open = session();
				const settling = settlingOf(open);

				if (open && settling) void actions.changeSettling(open.identifier, settling);
			},
		},
		{
			identifier: "session.stop",
			icon: circleStopIcon,
			label: () => t("session.stop"),
			menuLabel: () => t("menu.stop"),
			words: () => t("session.stopWords"),
			exists: () => stopTurn() !== undefined,
			available: () => !isAway(),
			run: () => stopTurn()?.(),
		},
		{
			identifier: "queue.continue",
			icon: playIcon,
			label: () => t("queue.commands.continue"),
			menuLabel: () => t("menu.continueQueue"),
			words: () => t("queue.commands.words"),
			exists: () => waiting()?.paused !== undefined,
			available: canUseQueue,
			run: () => useQueue((queue) => void queue.goOn()),
		},
		{
			identifier: "queue.sendNext",
			icon: arrowUpIcon,
			label: () => t("queue.commands.sendNext"),
			menuLabel: () => t("menu.sendNext"),
			words: () => t("queue.commands.words"),
			exists: hasWaiting,
			available: canUseQueue,
			run: () => useQueue((queue) => void queue.sendNow(queue.prompts[0].identifier)),
		},
		{
			identifier: "queue.changeLast",
			icon: pencilIcon,
			label: () => t("queue.commands.changeLast"),
			menuLabel: () => t("menu.changeLast"),
			words: () => t("queue.commands.words"),
			exists: () => waiting()?.prompts.some(({ senders = [] }) => senders.length === 0) === true,
			available: () => pluginOffOf(session()) === undefined,
			// It can ask first, and then the caret is for the message.
			run: () =>
				useQueue((queue) => {
					const last = queue.prompts.findLast((prompt) => prompt.writer === undefined);

					if (last) void queue.change(last.identifier).then(() => composerInput?.focus());
				}),
		},
		{
			identifier: "session.delete",
			icon: trash2Icon,
			label: () => t("session.delete"),
			menuLabel: () => t("menu.delete"),
			words: () => t("session.deleteWords"),
			exists: () => session() !== undefined,
			available: () => !isAway(),
			run: () => {
				const open = session();

				if (open) void deleteSession(open.identifier);
			},
		},
		{
			identifier: "sidebar.toggle",
			icon: panelLeftIcon,
			label: () => t(navigation.sidebarOpen() ? "sidebar.hide" : "sidebar.show"),
			menuLabel: () => t(navigation.sidebarOpen() ? "menu.hideSidebar" : "menu.showSidebar"),
			words: () => t("sidebar.words"),
			shortcut: "mod+b",
			run: () => navigation.setSidebarOpen(!navigation.sidebarOpen()),
		},
		{
			identifier: "sessions.search",
			icon: searchIcon,
			label: () => t("sessionList.search.label"),
			menuLabel: () => t("menu.searchSessions"),
			words: () => t("sessionList.search.words"),
			// Mail and Notes search their lists with these keys. Command+F stays free for a search in the conversation.
			shortcut: "mod+alt+f",
			run: searchSessions,
		},
		{
			identifier: "settings.open",
			icon: settingsIcon,
			label: () => t("settings.open"),
			menuLabel: () => t("menu.settings"),
			words: () => t("settings.words"),
			shortcut: "mod+,",
			run: () => navigation.openSettings(),
		},
		{
			identifier: "settings.projects",
			icon: foldersIcon,
			label: () => t("settings.projects.open"),
			words: () => t("settings.projects.words"),
			run: () => navigation.openSettings(PROJECTS_PAGE),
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
			menuLabel: () => t(navigation.panelOpen() ? "menu.hidePanel" : "menu.showPanel"),
			words: () => t("viewPanel.words"),
			shortcut: "mod+alt+b",
			exists: canShowViewPanel,
			run: () => navigation.setPanelOpen(!navigation.panelOpen()),
		},
		{
			identifier: "viewPanel.closeTab",
			icon: xIcon,
			label: () => t("viewPanel.closeTab"),
			menuLabel: () => t("menu.closeTab"),
			shortcut: "mod+w",
			exists: showsTab,
			run: closeTab,
		},
	]);

	registerHistoryCommands(historySteps);

	// Without a tab, macOS closes the window with Command+W by itself. It also does it for the repeats of a held one, which
	// may have just closed the last tab, and a binding hears only a new press.
	if (platform.os === "macos") keymap.bind("mod+w", closeWindow);

	const windowInFront = (): WindowInFront => {
		if (focusedWindow()?.id === "settings") return "settings";

		return window.state()?.visible === true ? "main" : undefined;
	};

	/** A window that is none of ours, such as About Jade, closes as macOS has it. */
	const closeWindowInFront = () => {
		const front = focusedWindow();

		if (!front) return Menu.perform("close");

		return front.id === "settings" ? navigation.closeSettings() : closeWindow();
	};

	if (properties.showMenu)
		showApplicationMenu({
			show: properties.showMenu,
			inFront: windowInFront,
			showWindow: () => window.focus(),
			closeWindow: closeWindowInFront,
			commandCenter,
			settings: () => settingsTools,
		});

	const openView = (view: SessionView) => {
		navigation.openView(view);

		// What the keyboard pressed can go as the view opens, such as an item of a menu.
		if (inputModality() === "keyboard") viewTabs?.focus();
	};

	/** Opens what the open session changed, which its header names. */
	const openChanges = () => {
		const [first] = changesViews.values();

		if (first) openView(first.view);
	};

	/** The comments that wait for the next message of a session. */
	const commentsOf = (shown: Session): ComposerComments => ({
		comments: comments
			.of(shown.identifier)
			.map((comment) => ({ ...comment, path: pathWithin(shown.folder, comment.file) })),
		onPoint: (identifier) => {
			comments.point(shown.identifier, identifier);

			// The change of the file takes the keyboard once the comment is there.
			const [first] = changesViews.values();

			if (first) navigation.openView(first.view);
		},
		onRemove: (identifier) => comments.remove(shown.identifier, identifier),
		onRemoveAll: () => comments.removeAll(shown.identifier),
	});

	const startedTools: StartedTools = {
		families,
		started: sessions.started,
		count: (identifier) => countStarted(sessions.all(), identifier),
		costOf: (identifier) => sessions.opened(identifier).usage.cost,
		requestsOf,
		folds: navigation.folds,
		open: (identifier) => {
			openSession(identifier);

			// On a phone the view is a sheet over the conversation, which the person wants to see.
			if (platform.desktop) navigation.openView(startedView);
		},
		stop: (identifier) => actions.stopOf(identifier)?.(),
	};

	const openUsage = () => sessions.opened(session()?.identifier ?? "").usage;

	const openStarted = () => {
		const { identifier = "" } = session() ?? {};

		return { count: startedTools.count(identifier), total: sessions.started(identifier).total };
	};

	/** The buttons at the end of a phone's header. A new session has nothing for them yet. */
	const panelItems = computed((): HeaderItem[] =>
		session()
			? [
					{
						key: "views",
						symbol: "square.stack.3d.up",
						label: t("viewSheet.show"),
						disabled: !canShowViewPanel(),
						onPress: () => navigation.setPanelOpen(true),
					},
					contextItem(openUsage(), () => isContextOpen.set(true)),
				]
			: [],
	);

	/** The panel of each session, with its tabs. The views in it stay drawn while another session is open. */
	const viewPanels = () => (
		<Each of={navigation.panels()} key={(panel) => panel.session}>
			{(panel) => (
				<If when={sessions.find(panel().session)}>
					{(owner) => (
						<ViewPanel
							session={owner()}
							panel={panel()}
							shown={panel().session === navigation.session()}
							views={viewRegistry.entries()}
							offered={offeredViews()}
							onOpen={openView}
						/>
					)}
				</If>
			)}
		</Each>
	);

	/** The views of the open session on a phone, which has a list of them and no tabs. */
	const viewSheet = () => (
		<ViewSheet
			open={navigation.panelOpen()}
			session={session()}
			views={offeredViews()}
			wanted={comments.pointed() ? changesViews.values().next().value?.view.identifier : undefined}
			onClose={() => navigation.setPanelOpen(false)}
		/>
	);

	const Layout = platform.desktop ? Shell : PhoneShell;

	return (
		<OtherSessionsContext.Provider value={{ find: sessions.find, open: openSession }}>
			<StartedToolsContext.Provider value={startedTools}>
				<Layout
					panelPages={panelPages}
					onPanelPagesChange={(pages) => {
						if (!pages.includes("images")) imageView.set(undefined);
					}}
					images={<ImagePages {...imageActions} view={imageView()} onMove={moveImages} />}
					panelInFront={navigation.sessionInFront()}
					onPanelInFrontChange={navigation.setSessionInFront}
					panelName={newSession() ? t("newSession.title") : (session()?.title ?? "")}
					panelTitleMenu={(room) => (
						<If when={session()}>
							{(open) => (
								<TitleMenu
									session={open()}
									origins={originsOf(open(), sessions.find)}
									room={room()}
									onOpen={openOrigin}
								/>
							)}
						</If>
					)}
					sidebarOpen={navigation.sidebarOpen()}
					onSidebarOpenChange={(open) => {
						navigation.setSidebarOpen(open);

						returnCaret();
					}}
					sidebarTitle={properties.copyName}
					canStartSession={canStartSession()}
					onNewSession={showNewSession}
					search={sessions.search()}
					onSearch={(text) => sessions.search.set(text)}
					onOpenSettings={() => openSettings()}
					history={historySteps}
					sidebar={
						<SessionList
							hasBars={HAS_SYSTEM_BUTTONS}
							notice={listNotice()}
							isHostAway={host?.notice() !== undefined}
							sessions={listed()}
							loaded={sessions.isLoaded()}
							selected={navigation.session()}
							search={sessions.search()}
							searchRef={(input) => (sessionSearch = input)}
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
							folds={navigation.folds}
							onStop={(identifier) => {
								actions.stopOf(identifier)?.();

								returnCaret();
							}}
							settledOpen={navigation.settledOpen()}
							onSettledOpenChange={(open) => {
								navigation.setSettledOpen(open);

								returnCaret();
							}}
							onSettling={(identifier, settling) => {
								void actions.changeSettling(identifier, settling);

								returnCaret();
							}}
							onDelete={(identifier) => void deleteSession(identifier)}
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
										<SessionPath
											project={lookOf(open())}
											title={open().title}
											origins={originsOf(open(), sessions.find)}
											onOpen={openOrigin}
										/>
									)}
								</If>
							}
						>
							{(open) => (
								<SessionPath
									project={lookOf(starting.describe(open().settings, open().projectName))}
									title={t("newSession.title")}
								/>
							)}
						</If>
					}
					panelItems={panelItems()}
					panelActions={
						// Each session has its own ring, so that it moves only as its own context changes.
						<Each
							of={[session()?.identifier].filter((identifier) => identifier !== undefined)}
							key={(identifier) => identifier}
						>
							{(identifier) => (
								<>
									<If when={session()?.marks}>
										{(marks) => <BranchMark marks={marks()} isShort={navigation.panelOpen()} onPress={openChanges} />}
									</If>
									<ContextRing
										usage={sessions.opened(identifier()).usage}
										started={{
											count: startedTools.count(identifier()),
											total: sessions.started(identifier()).total,
										}}
									/>
								</>
							)}
						</Each>
					}
					hasNotices={hasNotices()}
					notices={
						<>
							<If when={hasHostBanner() ? host : undefined}>
								{(link) => <HostBanner host={link()} onAct={returnCaret} />}
							</If>
							<If when={!sessions.drafts.isSaved()}>
								<Banner attention text={t("drafts.notSaved")} surfaceClass={conversationWidth} />
							</If>
							{failureBanner(conversationWidth)}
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
						</>
					}
					panel={
						<>
							<If
								when={newSession()}
								else={
									<If
										when={session()}
										else={
											<If
												when={hostProblem()}
												else={<If when={emptyPanel()}>{(empty) => <EmptyPage {...empty()} />}</If>}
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
												{(shown) => {
													const { identifier } = shown();
													const choices = computed(() =>
														sessionChoices(sessions, {
															session: shown(),
															agent: agentIdentifier(shown().agent),
															onUse: starting.remember,
															onChoose: (option, value, effort) =>
																void actions.chooseOption(identifier, option, value, effort),
															slowPick: actions.slowPickOf(identifier),
															shelf,
														}),
													);
													const images = imagesOf(identifier, () => choices().model?.images);
													const queue = createQueue(
														{
															source: sessions,
															drafts,
															images,
															actions,
															folder: () => shown().folder,
															confirmDiscard: () => confirmDiscard("change"),
														},
														identifier,
														() => choices().model?.images,
													);

													openQueue = queue;

													return (
														<Conversation
															session={shown()}
															opened={sessions.opened(shown().identifier)}
															startedFrom={navigation.startedFrom()}
															reading={readingOf(shown().identifier)}
															draft={drafts.read(shown().identifier)}
															autoFocus={navigation.focusesComposer()}
															inputRef={(input) => (composerInput = input)}
															onDraftChange={(text) => drafts.write(shown().identifier, text)}
															choices={choices()}
															images={images()}
															comments={commentsOf(shown())}
															readImage={(image) => sessions.readImage(identifier, image)}
															onOpenImages={(shownImages, index) =>
																openImages({ session: identifier, images: shownImages, index })
															}
															onCopyImage={(file) => void actions.copyImage(file)}
															onSaveImage={(file, name) => void actions.saveImage(file, name)}
															requests={requestsOf(shown().identifier)}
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
															pluginOff={pluginOffOf(shown())}
															onSend={(text) => void actions.send(shown().identifier, text)}
															onStop={actions.stopOf(shown().identifier)}
															liveUnder={countLive(families().under.get(shown().identifier))}
															stoppableUnder={countStoppable(families().under.get(shown().identifier))}
															onStopAll={() => void actions.stopAll(shown().identifier)}
														/>
													);
												}}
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
													shelf,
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
														openImages({ session: identifier, images: shownImages, index })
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
													onLeave={navigation.sessionBehind() === undefined ? undefined : leaveNewSession}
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
					viewPanelOpen={navigation.panelOpen()}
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
							views={viewRegistry.entries()}
							offered={offeredViews()}
							onOpen={openView}
							onSelect={navigation.selectTab}
							onClose={(tab) => {
								navigation.closeTab(tab);

								// The panel closes with its last tab.
								if (pointerPressed() && !navigation.panelOpen()) composerInput?.focus();
							}}
						/>
					}
					viewPanel={platform.desktop ? viewPanels() : viewSheet()}
				/>
				<If when={platform.desktop}>
					<ImageViewer {...imageActions} view={imageView()} onMove={moveImages} onClose={closeImages} />
				</If>
				<ContextSheet
					open={isContextOpen()}
					usage={openUsage()}
					started={openStarted()}
					onClose={() => isContextOpen.set(false)}
				/>
				<CommandCenter
					state={commandCenter}
					sessions={sessions.all()}
					selected={navigation.session()}
					onSelect={openSession}
				/>
				<Settings
					open={navigation.settingsOpen()}
					page={navigation.settingsPage()}
					preferences={properties.preferences}
					sessions={sessions}
					hasDraft={drafts.has}
					access={platform.desktop ? properties.background?.access : undefined}
					onPageChange={navigation.showSettingsPage}
					onPage={navigation.onSettingsPage}
					onTools={(tools) => (settingsTools = tools)}
					onClose={navigation.closeSettings}
				/>
				<ContrastReader onChange={increaseContrast} />
			</StartedToolsContext.Provider>
		</OtherSessionsContext.Provider>
	);
}
