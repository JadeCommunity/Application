import type { WaitingPrompt } from "../../../sessions/queue";
import type { ReadImage } from "../../../sessions/shown-images";
import type { Stops } from "../../stops";
import type { Reorder } from "./reorder";
import type { Glyph } from "@jade/icons";
import type { Bounds } from "nsh";

import { Icon } from "@jade/components/icon";
import { Tooltip } from "@jade/components/tooltip";
import {
	arrowUpIcon,
	clockIcon,
	gripVerticalIcon,
	messageSquareIcon,
	pencilIcon,
	trash2Icon,
	undo2Icon,
} from "@jade/icons";
import { cleanup, keymap, platform, signal, Text, View } from "nsh";
import { Button, ContextMenu } from "nsh/base";
import { t } from "nsh/i18n";

import { formatCount } from "../../../sessions/format";
import { nameImages } from "../../../sessions/shown-images";
import { Picture } from "../../atoms/picture";
import { OtherSessionsContext } from "../../other-sessions";
import { queueActionClasses, queuedPromptClasses } from "./classes";
import { queueMenu } from "./menu";
import { SwipedRow } from "./swiped-row";

/** The images that a row shows. The others are a number. */
const SHOWN_IMAGES = 3;

/** How far the pointer goes before it moves a row, in points. Until then it presses it. */
const DRAG_DISTANCE = 4;

/** The keys that do what a button of the row that has the keyboard does, which its tooltip shows. */
const KEYS = { sendNow: "mod+enter", change: "enter", remove: "backspace" };

/** What the buttons of a row are called for the arrows, from the left. */
export const ROW_BUTTONS = ["sendNow", "change", "remove"];

type QueuedPromptProperties = {
	prompt: WaitingPrompt;

	/** Its place, from 0, and how many wait. */
	index: number;
	count: number;

	/** Whether nothing is over it in the card. */
	isFirst: boolean;

	/** The person changes it in the composer now. */
	isEdited: boolean;

	/** It goes as soon as the turn ended that it cancelled. */
	isSending: boolean;

	/** The person removed it, and its row takes that back. */
	isRemoved: boolean;

	/** The agent has it, or somebody removed it, and only its room is here until the press on the list ends. */
	isGone: boolean;

	/** Whether a turn runs, which ends when a prompt goes now. */
	stopsTurn: boolean;

	/** The host is away, so it takes nothing and gives no image. */
	disabled: boolean;

	stops: Stops;
	reorder: Reorder;

	read?: ReadImage;

	/** The layout gave it a place in the list. */
	onPlace: (bounds: Bounds) => void;

	onChange: () => void;

	/** Removes it, and says whether it is gone. */
	onRemove: () => Promise<boolean>;
	onRestore: () => void;
	onSendNow: () => void;

	/** Moves it by one place, up or down. */
	onStep: (by: 1 | -1) => void;

	/** Whether a finger moved it away from its red button, or any row. */
	isOpen: boolean;
	isAnyOpen: boolean;
	onOpenChange: (isOpen: boolean) => void;
};

/**
 * A prompt that waits. A press brings it into the composer, or opens the session that wrote it, and the pointer moves it to
 * another place. Its buttons show under the pointer and with the keyboard, over the end of its text. A finger has them in a
 * menu, and removes the prompt with a swipe. Screen readers have all of it as actions of the row.
 */
export function QueuedPrompt(properties: QueuedPromptProperties) {
	const { identifier } = properties.prompt;
	const { stops, reorder } = properties;
	const others = OtherSessionsContext();
	const hasPointer = signal(false);
	const hasKeyboard = signal(false);

	const isHeld = () => reorder.held() === identifier;
	const canAct = () => !properties.disabled && !properties.isSending && !properties.isEdited && !properties.isRemoved;
	const classes = () =>
		queuedPromptClasses({
			isFirst: properties.isFirst,
			isEdited: properties.isEdited,
			isOver: isHeld() || hasKeyboard(),
			isHeld: isHeld(),
			isRemoved: properties.isRemoved,
			isGone: properties.isGone,
			withoutText: properties.prompt.text === "",
		});

	const showsActions = () =>
		platform.desktop &&
		(properties.isRemoved || (canAct() && reorder.held() === undefined && (hasPointer() || hasKeyboard())));

	const images = () => properties.prompt.images;
	const text = () => properties.prompt.text || nameImages(images().length);

	const writer = () => {
		const { writer: session } = properties.prompt;

		return session === undefined ? undefined : (others.find(session)?.title ?? t("started.gone"));
	};

	const label = () => {
		const { prompt, index, count } = properties;
		const named = prompt.text !== "" && images().length > 0 ? `${prompt.text}, ${nameImages(images().length)}` : text();

		if (properties.isRemoved) return t("queue.removedRow", { text: named });

		const title = writer();
		const place = { position: formatCount(index + 1), count: formatCount(count) };

		return title === undefined
			? t("queue.row", { text: named, ...place })
			: t("queue.rowOfSession", { title, text: named, ...place });
	};

	const sendNowLabel = () => t(properties.stopsTurn ? "queue.stopAndSend" : "queue.sendNow");

	const actions = () => {
		// The same button takes it back.
		if (properties.isRemoved)
			return [
				{ name: "remove", icon: undo2Icon, label: t("queue.restore"), keys: KEYS.change, run: properties.onRestore },
			];

		const sendNow = {
			name: "sendNow",
			icon: arrowUpIcon,
			label: sendNowLabel(),
			keys: KEYS.sendNow,
			run: properties.onSendNow,
		};

		// The words are those of another session, and only a prompt of the person goes back to the field.
		if (properties.prompt.writer !== undefined) return [sendNow];

		return [
			sendNow,
			{ name: "change", icon: pencilIcon, label: t("queue.change"), keys: KEYS.change, run: properties.onChange },
			{
				name: "remove",
				icon: trash2Icon,
				label: t("queue.remove"),
				keys: KEYS.remove,
				run: () => void properties.onRemove(),
			},
		];
	};

	/** All that the row can do now, with the moves. */
	const offeredActions = () => {
		const moves = [
			{ name: "moveUp", label: t("queue.moveUp"), isThere: properties.index > 0 },
			{ name: "moveDown", label: t("queue.moveDown"), isThere: properties.index < properties.count - 1 },
		];

		return [...actions(), ...moves.filter(({ isThere }) => isThere)].map(({ name, label }) => ({ name, label }));
	};

	/** What a screen reader offers for the row. A press changes it already, or takes it back. */
	const spokenActions = () => (canAct() ? offeredActions().filter(({ name }) => name !== "change") : undefined);

	const canRemove = () => canAct() && properties.prompt.writer === undefined;

	const run = (name: string) => {
		if (name === "moveUp") return properties.onStep(-1);

		if (name === "moveDown") return properties.onStep(1);

		actions()
			.find((action) => action.name === name)
			?.run();
	};

	const markIcon = (): Glyph => {
		if (properties.isEdited) return pencilIcon;

		if (properties.isRemoved) return trash2Icon;

		// The pointer can move it from anywhere, and nothing else says so.
		if (hasPointer() && canAct() && properties.count > 1) return gripVerticalIcon;

		return properties.prompt.writer === undefined ? clockIcon : messageSquareIcon;
	};

	// The keys belong to the row only while the keyboard is on it.
	let unbind = () => {};

	cleanup(() => unbind());

	const act = (name: string) => () => {
		if (canAct()) run(name);
	};

	const bind = () => {
		const free = [
			keymap.bind({ [KEYS.remove]: act("remove"), delete: act("remove"), [KEYS.sendNow]: act("sendNow") }),
			keymap.bind({ "alt+up": act("moveUp"), "alt+down": act("moveDown") }, { repeat: true, when: "always" }),
		];

		unbind = () => {
			for (const release of free) release();
		};
	};

	const menu = () => queueMenu({ actions: new Set(offeredActions().map(({ name }) => name)), sendNow: sendNowLabel() });

	const row = () => (
		<Button
			ref={(element) => stops.keep(identifier, element)}
			focusable={stops.isCurrent(identifier)}
			accessibilityLabel={label()}
			accessibilityDescription={properties.isEdited ? t("queue.edit.title") : undefined}
			accessibilityActions={spokenActions()}
			class={classes().prompt()}
			onPress={() => {
				// As in Mail, a press only closes what a swipe opened.
				if (properties.isAnyOpen) return properties.onOpenChange(false);

				if (reorder.hasMoved()) return;

				if (properties.isRemoved) return properties.onRestore();

				if (properties.prompt.writer !== undefined) return others.open(properties.prompt.writer);

				properties.onChange();
			}}
			onAccessibilityAction={({ actionName }) => run(actionName)}
		>
			<View class={classes().mark()}>
				<If when={properties.isSending} else={<Icon glyph={markIcon()} size={14} class={classes().markIcon()} />}>
					<View testID="sendingQueued" class={classes().sending()} />
				</If>
			</View>
			<If when={images().length > 0}>
				<View class={classes().images()}>
					<Each of={images().slice(0, SHOWN_IMAGES)} key={(image) => image.identifier}>
						{(image) => (
							<View class={classes().image()}>
								<Picture
									image={image()}
									read={properties.read}
									isAway={() => properties.disabled}
									class={classes().picture()}
								/>
								<View class={classes().imageEdge()} />
							</View>
						)}
					</Each>
					<If when={images().length > SHOWN_IMAGES}>
						<Text class={classes().moreImages()}>{`+${formatCount(images().length - SHOWN_IMAGES)}`}</Text>
					</If>
				</View>
			</If>
			<Text class={classes().text()}>
				<If when={writer()}>{(title) => <Text class={classes().writer()}>{`${title()}  `}</Text>}</If>
				{text()}
			</Text>
			<If when={!platform.desktop && properties.isRemoved}>
				<Text class={classes().putBack()}>{t("queue.putBack")}</Text>
			</If>
		</Button>
	);

	return (
		<View
			testID="queuedPrompt"
			accessibilityElementsHidden={properties.isGone}
			class={classes().base()}
			style={{ translate: [0, reorder.offset(identifier)] }}
			// A finger scrolls the list, so there only the actions move a row.
			panActivation={platform.desktop && canAct() ? { activeOffsetY: DRAG_DISTANCE } : undefined}
			onResponderGrant={(event) => {
				reorder.take(identifier, event);

				return true;
			}}
			onResponderMove={reorder.move}
			onResponderRelease={reorder.release}
			onResponderTerminate={reorder.letGo}
			onLayout={({ bounds }) => properties.onPlace(bounds)}
			onMouseEnter={() => hasPointer.set(true)}
			onMouseLeave={() => hasPointer.set(false)}
			onFocusIn={() => {
				hasKeyboard.set(true);
				unbind();
				bind();
			}}
			onFocusOut={() => {
				hasKeyboard.set(false);
				unbind();
			}}
		>
			<If when={!platform.desktop} else={row()}>
				<SwipedRow
					canRemove={canRemove()}
					isOpen={properties.isOpen}
					onOpenChange={properties.onOpenChange}
					onRemove={properties.onRemove}
				>
					<ContextMenu
						disabled={!canAct() || properties.isOpen}
						items={menu()}
						trigger={row()}
						onSelect={({ id }) => run(id)}
					/>
				</SwipedRow>
			</If>
			<If when={showsActions()}>
				<View class={classes().actions()}>
					<View class={classes().actionsFade()} style={{ pointerEvents: "none" }} />
					<View class={classes().actionsButtons()}>
						<Each of={actions()} key={(action) => action.name}>
							{(action) => {
								const tooltip = (
									<Tooltip
										label={action().label}
										keys={keymap.label(action().keys)}
										placement="top"
										// The buttons can be at the edge of the window.
										align="end"
									/>
								);

								return (
									<Button
										ref={(element) => stops.keep(identifier, element, action().name)}
										focusable={stops.isCurrent(identifier, action().name)}
										accessibilityLabel={action().label}
										tooltip={tooltip}
										class={queueActionClasses().base()}
										onPress={() => action().run()}
									>
										<Icon glyph={action().icon} size={14} />
									</Button>
								);
							}}
						</Each>
					</View>
				</View>
			</If>
		</View>
	);
}
