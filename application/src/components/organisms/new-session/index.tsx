import type { NewSession as NewSessionDraft } from "../../../sessions/drafts";
import type { InputRef, LayoutAnimationAnimation, ScrollRef, ViewRef } from "nsh";

import { Icon } from "@jade/components/icon";
import { IconButton } from "@jade/components/icon-button";
import { linkIcon, trash2Icon } from "@jade/icons";
import { announce, computed, effect, LayoutAnimation, reduceMotion, Scroll, signal, Text, untracked, View } from "nsh";
import { t } from "nsh/i18n";

import { Composer } from "../../molecules/composer";
import { REDUCED_FADE_MILLISECONDS } from "../../motion";
import { bindPageKeys, PAGE } from "../../page-keys";
import { newSessionClasses } from "./classes";

const REDUCED_FADE: LayoutAnimationAnimation = { type: "easeOut", property: "opacity" };

type NewSessionProperties = {
	draft: NewSessionDraft;

	/** The composer takes the focus as the screen shows. */
	autoFocus?: boolean;

	/** Takes the input of the composer, such as to focus it. */
	inputRef?: (input: InputRef) => void;

	onPromptChange: (text: string) => void;

	/** Takes the height of the composer with the message, for where the composer goes with it. */
	onSend: (text: string, composerHeight: number) => void;

	onDiscard: () => void;

	/** The person goes back to what was open before. The draft stays. */
	onLeave: () => void;
};

/**
 * The screen of a session that nobody has started. When a link filled it in, a notice says so, the composer grows with
 * its text and only the button under it sends, so whoever sends the prompt has had all of it on the screen.
 */
export function NewSession(properties: NewSessionProperties) {
	let scroll: ScrollRef | undefined;
	let height = 0;
	let top = 0;
	let composerHeight = 0;

	const classes = () => newSessionClasses();
	const linkPrompt = computed(() => properties.draft.linkPrompt);
	const notice = signal<ViewRef>();

	// Another link can bring its text while the person is at the end of the last one.
	effect(() => {
		if (linkPrompt() === undefined) return;

		scroll?.scrollTo({ y: 0, animated: false });

		// A live region would say nothing, because it shows together with its text.
		untracked(() => announce(`${t("newSession.fromLink.title")}. ${t("newSession.fromLink.text")}`));
	});

	bindPageKeys((direction) => {
		scroll?.scrollTo({ y: Math.max(0, top + direction * PAGE * height), animated: false });
	});

	const send = (text: string) => {
		// Without a motion of the composer, the screen fades into the conversation. What only changes its place does not move.
		if (reduceMotion())
			LayoutAnimation.configureNext({
				duration: REDUCED_FADE_MILLISECONDS,
				create: REDUCED_FADE,
				delete: REDUCED_FADE,
			});

		properties.onSend(text, composerHeight);
	};

	return (
		<Scroll
			ref={(element) => (scroll = element)}
			onLayout={({ bounds }) => (height = bounds.size.height)}
			onScroll={({ offset }) => (top = offset.y)}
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
				<View onLayout={({ bounds }) => (composerHeight = bounds.size.height)}>
					<Composer
						sharedElement={properties.draft.identifier}
						model={properties.draft.settings.model}
						effort={properties.draft.settings.effort}
						draft={properties.draft.prompt}
						onDraftChange={properties.onPromptChange}
						autoFocus={properties.autoFocus}
						inputRef={properties.inputRef}
						wholeDraft={linkPrompt() !== undefined}
						describedBy={linkPrompt() === undefined ? undefined : notice()}
						onEscape={properties.onLeave}
						onSend={send}
					/>
				</View>
			</View>
		</Scroll>
	);
}
