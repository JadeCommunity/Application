import type { ComposerChoices } from "../../../sessions/choices";
import type { ComposerImages } from "../../../sessions/images";
import type { MenuButtonItem } from "nsh/base";

import { arrowUpIcon, checkIcon, plusIcon, squareIcon } from "@jade/icons";
import { computed, createMotion, Picker, signal, Text, View } from "nsh";
import { t } from "nsh/i18n";

import { formatCount } from "../../../sessions/format";
import { IMAGE_EXTENSIONS } from "../../../sessions/images";
import { SystemButton } from "../../atoms/system-button";
import { AgentSheet } from "../../molecules/agent-sheet";
import { AgentButton } from "../../molecules/agent-sheet/button";
import { phoneBarClasses } from "./classes";

/** What the round button at the end does. */
export type MainAction = "send" | "queue" | "save";

type PhoneBarProperties = {
	/** The composer is one line, without the focus. The text stands between the buttons then, and the model waits. */
	isLine: boolean;

	/** The first line of the text, which the input itself would cut without a word. */
	firstLine?: string;

	/** How high the row is while the composer is one line, in points, so that the buttons stand in the middle of the text. */
	lineHeight: number;

	/** Tells how high the row is, which grows with the text size of the person. */
	onHeight: (points: number) => void;

	/** Tells how much room the buttons at the end take. */
	onEnd: (points: number) => void;

	choices: ComposerChoices;
	images: ComposerImages;

	action: MainAction;

	/** The message is on its way, and nothing else can go. */
	isSending: boolean;

	/** There is nothing to send, or it cannot be sent now. */
	cannotSend: boolean;
	onSend: () => void;

	/** Whether something is written or waits beside the text. Without it, the button of a turn that runs stops that. */
	hasDraft: boolean;

	/** Ends the turn that runs. */
	onStop?: () => void;

	/** How many sessions under this one can be stopped with it. */
	stoppableUnder: number;
	onStopAll?: () => void;
};

/** What each action is called and how it looks. */
const ACTIONS = {
	send: { label: "composer.send", symbol: "arrow.up", glyph: arrowUpIcon },
	queue: { label: "composer.queue", symbol: "arrow.up", glyph: arrowUpIcon },
	save: { label: "queue.edit.save", symbol: "checkmark", glyph: checkIcon },
} as const;

/** The width of a round button with the room for a finger around it, in points. */
const ROUND_BUTTON = 44;

/** How long the model takes to go, and the first line to come after it, in milliseconds. */
const MODEL_MILLISECONDS = 100;
const LINE_MILLISECONDS = 150;

type FirstLineProperties = { text: string };

/** The first line of a draft, which comes once the model that stood in its place is gone. */
function FirstLine(properties: FirstLineProperties) {
	const entrance = createMotion({ enter: "fadeIn", duration: LINE_MILLISECONDS, delay: MODEL_MILLISECONDS });

	return (
		<Text class={phoneBarClasses().line()} style={entrance.style}>
			{properties.text}
		</Text>
	);
}

/**
 * The buttons of a phone's composer: what adds something, the model, and at the end the permission mode and the button that
 * sends. While the agent works and nothing is written, that one stops it. With a text it sends that to the queue, and the
 * one that stops stands beside it. They are a row under the text, and stand around it while the composer is one line.
 */
export function PhoneBar(properties: PhoneBarProperties) {
	const classes = () => phoneBarClasses({ isLine: properties.isLine });

	const look = () => ACTIONS[properties.action];
	const isRunning = () => properties.onStop !== undefined;

	const width = signal(0);
	const isChoosing = signal(false);

	/** The room of the row beside the round buttons, in points. */
	const room = computed(() => {
		const round = isRunning() && properties.hasDraft ? 3 : 2;

		return width() === 0 ? undefined : width() - round * ROUND_BUTTON;
	});

	const hasChoice = () => properties.choices.model !== undefined || properties.choices.mode !== undefined;

	const sources = (): MenuButtonItem[] => [
		{ id: "photos", label: t("images.fromPhotos"), icon: "photo.on.rectangle" },
		{ id: "files", label: t("images.fromFiles"), icon: "folder" },
	];

	const add = async (source: string) => {
		const files =
			source === "photos"
				? (await Picker.pickImages({ multiple: true })).map(({ file }) => file)
				: (
						await Picker.pickFiles({
							multiple: true,
							filters: [{ name: t("images.files"), extensions: [...IMAGE_EXTENSIONS] }],
						})
					).flatMap(({ file }) => file ?? []);

		if (files.length > 0) properties.images.addPasted(files);
	};

	const stops = (): MenuButtonItem[] | undefined =>
		properties.stoppableUnder > 0
			? [
					{ id: "stop", label: t("composer.stop"), icon: "stop.fill" },
					{
						id: "stopAll",
						label: t("started.stopAll"),
						subtitle: t("started.stopAllHint", { count: formatCount(properties.stoppableUnder) }),
						icon: "stop.circle",
						destructive: true,
					},
				]
			: undefined;

	const stop = (tone: "strong" | "quiet") => (
		<SystemButton
			testID="stop"
			tone={tone}
			label={t("composer.stop")}
			symbol="stop.fill"
			glyph={squareIcon}
			menu={stops()}
			class={classes().button()}
			onSelect={(item) => (item === "stopAll" ? properties.onStopAll?.() : properties.onStop?.())}
			onPress={properties.onStop}
		/>
	);

	return (
		<View
			class={classes().base()}
			style={{ height: properties.isLine ? properties.lineHeight : undefined }}
			onLayout={({ bounds }) => {
				width.set(bounds.size.width);

				if (!properties.isLine) properties.onHeight(bounds.size.height);
			}}
		>
			<SystemButton
				testID="add"
				tone="quiet"
				label={t("images.add")}
				symbol="plus"
				glyph={plusIcon}
				disabled={!properties.images.takesMore}
				menu={sources()}
				class={classes().button()}
				onSelect={(source) => void add(source)}
			/>
			{/* It stays while it is out of sight, because its sheet takes the focus from the text. */}
			<View
				class={classes().model()}
				style={{ pointerEvents: properties.isLine ? "none" : "auto" }}
				accessibilityElementsHidden={properties.isLine}
			>
				<If when={hasChoice()}>
					<AgentButton
						model={properties.choices.model}
						mode={properties.choices.mode}
						room={room()}
						onPress={() => isChoosing.set(true)}
					/>
				</If>
			</View>
			<View class={classes().text()} style={{ pointerEvents: "none" }} accessibilityElementsHidden>
				<If when={properties.isLine ? properties.firstLine : undefined}>{(line) => <FirstLine text={line()} />}</If>
			</View>
			<View class={classes().end()} onLayout={({ bounds }) => properties.onEnd(bounds.size.width)}>
				{/* Without the room for the model, the shield stands for it, and opens the same sheet. */}
				<If when={properties.isLine ? properties.choices.mode : undefined}>
					{(mode) => (
						<AgentButton
							model={properties.choices.model}
							mode={mode()}
							isBrief
							class={classes().button()}
							onPress={() => isChoosing.set(true)}
						/>
					)}
				</If>
				<If
					when={isRunning() && !properties.hasDraft}
					else={
						<>
							<If when={isRunning()}>{stop("quiet")}</If>
							<SystemButton
								testID="send"
								tone="prominent"
								label={t(properties.isSending ? "composer.sending" : look().label)}
								symbol={look().symbol}
								glyph={look().glyph}
								busy={properties.isSending}
								disabled={properties.cannotSend}
								class={classes().button()}
								onPress={properties.onSend}
							/>
						</>
					}
				>
					{stop("strong")}
				</If>
			</View>
			<AgentSheet
				model={properties.choices.model}
				mode={properties.choices.mode}
				open={isChoosing()}
				onClose={() => isChoosing.set(false)}
			/>
		</View>
	);
}
