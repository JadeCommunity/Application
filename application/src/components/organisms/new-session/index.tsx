import type { NewSession as NewSessionDraft } from "../../../sessions/drafts";

import { Icon } from "@jade/components/icon";
import { IconButton } from "@jade/components/icon-button";
import { linkIcon, trash2Icon } from "@jade/icons";
import { Scroll, Text, View } from "nsh";
import { t } from "nsh/i18n";

import { Composer } from "../../molecules/composer";
import { newSessionClasses } from "./classes";

type NewSessionProperties = {
	draft: NewSessionDraft;
	onPromptChange: (text: string) => void;
	onSend: (text: string) => void;
	onDiscard: () => void;
};

/**
 * The screen of a session that a link filled in and nobody has started. The composer grows with its text and the button
 * that sends is under it, so whoever sends the prompt has had all of it on the screen.
 */
export function NewSession(properties: NewSessionProperties) {
	const classes = () => newSessionClasses();

	return (
		<Scroll class={classes().base()} contentClass={classes().content()}>
			<View class={classes().column()}>
				<View class={classes().notice()} accessibilityLiveRegion="polite">
					<Icon glyph={linkIcon} class={classes().noticeIcon()} />
					<View class={classes().noticeTexts()}>
						<Text class={classes().noticeTitle()}>{t("newSession.fromLink.title")}</Text>
						<Text class={classes().noticeText()}>{t("newSession.fromLink.text")}</Text>
					</View>
					<IconButton icon={trash2Icon} label={t("newSession.discard")} onPress={properties.onDiscard} />
				</View>
				<Composer
					model={properties.draft.settings.model}
					effort={properties.draft.settings.effort}
					draft={properties.draft.prompt}
					onDraftChange={properties.onPromptChange}
					wholeDraft
					onSend={properties.onSend}
				/>
			</View>
		</Scroll>
	);
}
