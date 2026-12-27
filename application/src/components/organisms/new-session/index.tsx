import type { AgentRefresh, ComposerChoices } from "../../../sessions/choices";
import type { NewSession as NewSessionDraft } from "../../../sessions/drafts";
import type { ComposerImages } from "../../../sessions/images";
import type { ShownImage } from "../../../sessions/shown-images";
import type { ComposerFiles } from "../composer/completion";
import type { Agent } from "jade-client";
import type { InputRef, ScrollRef, ViewRef } from "nsh";

import { Icon } from "@jade/components/icon";
import { IconButton } from "@jade/components/icon-button";
import { linkIcon, trash2Icon } from "@jade/icons";
import { announce, computed, effect, platform, Scroll, signal, Text, untracked, View } from "nsh";
import { t } from "nsh/i18n";

import { isReady } from "../../../sessions/starting";
import { AboveKeyboard } from "../../atoms/above-keyboard";
import { createComposerPlace } from "../../composer-place";
import { ImageDropArea } from "../../molecules/image-drop-area";
import { NoAgent } from "../../molecules/no-agent";
import { fadeWithLessMotion } from "../../motion";
import { bindPageKeys, PAGE } from "../../page-keys";
import { createSoftEdges, HAS_SOFT_EDGES } from "../../soft-edges";
import { Composer } from "../composer";
import { newSessionClasses } from "./classes";

/** In a page lower than this, in points, what the agents need has no room for a sign over it. */
const LOW_PAGE = 520;

type NewSessionProperties = {
	draft: NewSessionDraft;

	/** The text that waits to be sent. */
	prompt: string;

	choices: ComposerChoices;

	/** The images that wait for the first message. */
	images: ComposerImages;

	/** The files that it names, and the search for others. */
	files: ComposerFiles;
	onOpenImages: (images: readonly ShownImage[], index: number) => void;

	/** The agents of the host, once it said which it has. Without one that can start, a notice says what to do. */
	agents?: readonly Agent[];

	refreshAgents: AgentRefresh;

	/** Opens the settings on the plugins. */
	onOpenPlugins: () => void;

	/** The composer takes the focus as the screen shows. */
	autoFocus?: boolean;

	/** Takes the input of the composer, such as to focus it. */
	inputRef?: (input: InputRef) => void;

	/** The session starts, and its text stays until the host took it. */
	isStarting: boolean;

	/** No session can start now. The person can write all the same. */
	sendDisabled?: boolean;

	onPromptChange: (text: string) => void;

	onSend: (text: string) => void;

	onDiscard: () => void;

	/** The person goes back to what was open before, if something was. The draft stays. */
	onLeave?: () => void;
};

/**
 * The screen of a session that nobody has started. When a link filled it in, a notice says so, the composer grows with
 * its text and only the button under it sends, so whoever sends the prompt has had all of it on the screen.
 */
export function NewSession(properties: NewSessionProperties) {
	let input: InputRef | undefined;
	let hasRefreshed = false;
	let scroll: ScrollRef | undefined;
	let height = 0;
	let top = 0;

	const classes = () => newSessionClasses({ isPhone: !platform.desktop });
	const edges = createSoftEdges();
	const linkPrompt = computed(() => properties.draft.linkPrompt);
	const notice = signal<ViewRef>();

	/**
	 * Whether the composer stands where that of a conversation does, as on a phone. The text of a link stays in the middle and
	 * scrolls, because the person has to have had all of it on the screen (D-0129).
	 */
	const isAtBottom = () => !platform.desktop && linkPrompt() === undefined;
	const { under, spare } = createComposerPlace();
	const composerHeight = signal(0);
	const isLow = signal(false);

	effect(() => {
		if (linkPrompt() === undefined) return;

		// A live region would say nothing, because it shows together with its text.
		untracked(() => announce(`${t("newSession.fromLink.title")}. ${t("newSession.fromLink.text")}`));
	});

	const isWithoutAgent = computed(() => properties.agents !== undefined && !properties.agents.some(isReady));

	// The keyboard of a phone would cover the button that looks for the agents again. The host can take a while to say that no
	// agent can start, and a person who writes by then goes on.
	effect(() => {
		if (!platform.desktop && isWithoutAgent() && untracked(() => properties.prompt) === "") input?.blur();
	});

	// The button goes with the notice once an agent can start, and the caret would be nowhere.
	effect(() => {
		if (isWithoutAgent() || !hasRefreshed) return;

		hasRefreshed = false;
		input?.focus();
	});

	bindPageKeys((direction) => {
		scroll?.scrollTo({ y: Math.max(0, top + direction * PAGE * height), animated: false });
	});

	const send = (text: string) => {
		// Without a motion of the composer, the screen fades into the conversation.
		fadeWithLessMotion();

		properties.onSend(text);
	};

	const drawComposer = () => (
		<Composer
			started={false}
			session={properties.draft.identifier}
			choices={properties.choices}
			images={properties.images}
			files={properties.files}
			onOpenImages={properties.onOpenImages}
			draft={properties.prompt}
			onDraftChange={properties.onPromptChange}
			autoFocus={properties.autoFocus}
			inputRef={(element) => {
				input = element;
				properties.inputRef?.(element);
			}}
			isSending={properties.isStarting}
			sendDisabled={properties.sendDisabled}
			wholeDraft={linkPrompt() !== undefined}
			describedBy={linkPrompt() === undefined ? undefined : notice()}
			onEscape={properties.onLeave}
			onSend={send}
		/>
	);

	return (
		<ImageDropArea images={properties.images} onDrop={() => input?.focus()}>
			<Scroll
				ref={(element) => {
					scroll = element;
					edges.keep(element);
				}}
				onLayout={({ bounds }) => {
					height = bounds.size.height;
					isLow.set(height < LOW_PAGE);
				}}
				onScroll={({ offset }) => (top = offset.y)}
				keyboardDismissMode={platform.desktop ? "none" : "interactive"}
				class={classes().base()}
				contentClass={classes().content()}
			>
				<View class={classes().column()}>
					<If when={linkPrompt() !== undefined}>
						<View class={classes().notice()}>
							<Icon glyph={linkIcon} class={classes().noticeIcon()} />
							<View ref={(texts) => notice.set(texts)} class={classes().noticeTexts()}>
								<Text class={classes().noticeTitle()}>{t("newSession.fromLink.title")}</Text>
								<Text class={classes().noticeText()}>{t("newSession.fromLink.text")}</Text>
							</View>
							<IconButton icon={trash2Icon} label={t("newSession.discard")} onPress={properties.onDiscard} />
						</View>
					</If>
					<If when={isWithoutAgent()}>
						<NoAgent
							agents={properties.agents ?? []}
							refresh={{
								isRunning: properties.refreshAgents.isRunning,
								run: () => {
									hasRefreshed = true;
									properties.refreshAgents.run();
								},
							}}
							withoutSign={isLow()}
							onOpenPlugins={properties.onOpenPlugins}
						/>
					</If>
					<If when={!isAtBottom()}>{drawComposer()}</If>
				</View>
				{/* The composer stands over the end of the page, which keeps clear of it. */}
				<If when={isAtBottom()}>
					<View style={{ height: composerHeight() }} />
				</If>
			</Scroll>
			<If when={HAS_SOFT_EDGES}>
				<View ios={edges.over("top")} class={classes().header()} style={{ pointerEvents: "none" }} />
			</If>
			<If when={isAtBottom()}>
				<AboveKeyboard reach={composerHeight()} spare={spare()}>
					<View
						class={classes().bottom()}
						style={{ pointerEvents: "box-none", paddingBottom: under() }}
						onLayout={({ bounds }) => composerHeight.set(bounds.size.height)}
					>
						{drawComposer()}
					</View>
				</AboveKeyboard>
			</If>
		</ImageDropArea>
	);
}
