import type { WaitingPrompt } from "../../../sessions/queue";
import type { ReadImage } from "../../../sessions/shown-images";
import type { Stops } from "../../stops";
import type { Reorder } from "./reorder";
import type { Glyph } from "@jade/icons";
import type { Bounds, JSX } from "nsh";

import { Icon } from "@jade/components/icon";
import { Tooltip } from "@jade/components/tooltip";
import { arrowUpIcon, gripVerticalIcon, pencilIcon, trash2Icon, undo2Icon, xIcon } from "@jade/icons";
import { cleanup, keymap, platform, signal, Text, View } from "nsh";
import { Button, ContextMenu } from "nsh/base";
import { t } from "nsh/i18n";
import { Haptics } from "nsh/mobile";

import { formatCount } from "../../../sessions/format";
import { nameImages } from "../../../sessions/shown-images";
import { CommentCount } from "../../atoms/comment-count";
import { CutText } from "../../atoms/cut-text";
import { Picture } from "../../atoms/picture";
import { SwipedRow } from "../../atoms/swiped-row";
import { countComments } from "../../describe-comment";
import { OtherSessionsContext } from "../../other-sessions";
import { besideLine, growing, isTextLarge } from "../../text-size";
import { QueueButton } from "./button";
import { queuedPromptClasses } from "./classes";
import { queueMenu } from "./menu";

/** The images that a row shows. The others are a number. */
const SHOWN_IMAGES = 3;

/** How far the pointer goes before it moves a row, and how far a finger on the grip does, in points. */
const DRAG_DISTANCE = 4;
const GRIP_DISTANCE = 2;

/** The most of a text that its tooltip shows, in characters, so that it fits on the screen. The composer has all of it. */
const HINT_LENGTH = 1200;

/** The keys that do what a button of the row that has the keyboard does, which its tooltip shows. */
const KEYS = { sendNow: "mod+enter", change: "enter", remove: "backspace" };

/** What the buttons of a row are called for the arrows, from the left. */
export const ROW_BUTTONS = ["sendNow", "remove"];

type QueuedPromptProperties = {
	prompt: WaitingPrompt;

	/** Its place, from 0, and how many wait. */
	index: number;
	count: number;

	/** It goes next and stands for the queue, whose other rows do not show. */
	isAlone: boolean;

	/** The button that shows the other rows, at the end of the first one. */
	toggle?: JSX.Element;

	/** Where that button is for this row: at its end, or over it. */
	togglePlace: "none" | "beside" | "above";

	/** It has the buttons while no row has the pointer or the keyboard. */
	isNext: boolean;

	/** The buttons have room beside the text. */
	hasRoom: boolean;

	/** The person changes it in the composer now. */
	isEdited: boolean;

	/** It goes as soon as the turn ended that it cancelled. */
	isSending: boolean;

	/** The person removed it, and its row takes that back. */
	isRemoved: boolean;

	/** It left the queue, and its row waits for the end of a press on another one. */
	isGone: boolean;

	/** Whether sending it now ends the turn that runs. */
	stopsTurn: boolean;

	/** The host is away, so it takes nothing and gives no image. */
	disabled: boolean;

	stops: Stops;
	reorder: Reorder;

	/** Gets the images, which the host has. */
	read?: ReadImage;

	/** The layout gave it its place. */
	onPlace: (bounds: Bounds) => void;

	/** The pointer or the keyboard came to the row, or left it. */
	onPointer: (isThere: boolean) => void;
	onKeyboard: (isThere: boolean) => void;

	/** Shows the other rows, which a press on the grip of a row that stands for all of them asks for. */
	onOpenAll: () => void;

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
 * A prompt that waits, on one line: a grip, its text and its buttons. A press brings it into the composer, which has the room
 * for a long one, or opens the session that wrote it. The pointer moves it from anywhere, and a finger from its grip. A finger
 * has the buttons in a menu, and removes the prompt with a swipe. Screen readers have all of it as actions of the row.
 */
export function QueuedPrompt(properties: QueuedPromptProperties) {
	const { identifier } = properties.prompt;
	const { stops, reorder } = properties;
	const others = OtherSessionsContext();
	const hasPointer = signal(false);
	const hasKeyboard = signal(false);
	const isCut = signal(false);

	const isHeld = () => reorder.held() === identifier;
	const canAct = () => !properties.disabled && !properties.isSending && !properties.isEdited && !properties.isRemoved;
	const canMove = () => canAct() && !properties.isAlone && properties.count > 1;

	const classes = () =>
		queuedPromptClasses({
			isLarge: isTextLarge(),
			hasRoom: properties.hasRoom,
			toggle: properties.hasRoom ? "none" : properties.togglePlace,
			isEdited: properties.isEdited,
			isOver: isHeld() || hasKeyboard(),
			isHeld: isHeld(),
			isRemoved: properties.isRemoved,
			isGone: properties.isGone,
			withoutText: properties.prompt.text === "",
		});

	const showsButtons = () => {
		if (properties.isRemoved) return true;

		return (
			platform.desktop &&
			canAct() &&
			reorder.held() === undefined &&
			(hasPointer() || hasKeyboard() || properties.isNext)
		);
	};

	const images = () => properties.prompt.images;
	const comments = () => properties.prompt.comments.length;

	/** What else the prompt has, in words. */
	const rest = () => [
		...(images().length > 0 ? [nameImages(images().length)] : []),
		...(comments() > 0 ? [countComments(comments(), "inFile")] : []),
	];
	const text = () => properties.prompt.text || rest().join(", ");

	/** The text without its lines, of which only the first one would show. */
	const line = () => text().trim().replaceAll(/\s+/g, " ");

	const writer = () => {
		const { writer: session } = properties.prompt;

		return session === undefined ? undefined : (others.find(session)?.title ?? t("started.gone"));
	};

	const label = () => {
		const { prompt, index, count } = properties;
		const named = prompt.text === "" ? text() : [prompt.text, ...rest()].join(", ");

		if (properties.isRemoved) return t("queue.removedRow", { text: named });

		const title = writer();
		const place = { position: formatCount(index + 1), count: formatCount(count) };

		return title === undefined
			? t("queue.row", { text: named, ...place })
			: t("queue.rowOfSession", { title, text: named, ...place });
	};

	/** What goes on with it, in the place of the buttons. */
	const note = () => {
		if (properties.isEdited) return t("queue.inField");

		if (properties.isSending && properties.stopsTurn) return t("queue.stopping");

		return undefined;
	};

	const sendLabel = () => t(properties.stopsTurn ? "queue.button.stopAndSend" : "queue.button.send");
	const sendHint = () => t(properties.stopsTurn ? "queue.stopAndSend" : "queue.sendNow");
	const isOfPerson = () => properties.prompt.writer === undefined;

	/** All that the row can do now, for the menu of a finger and for screen readers. Only the person's own words change. */
	const offeredActions = () =>
		[
			{ name: "sendNow", label: sendHint(), isThere: true },
			{ name: "change", label: t("queue.change"), isThere: isOfPerson() },
			{ name: "remove", label: t("queue.remove"), isThere: isOfPerson() },
			{ name: "moveUp", label: t("queue.moveUp"), isThere: properties.index > 0 },
			{ name: "moveDown", label: t("queue.moveDown"), isThere: properties.index < properties.count - 1 },
		].filter(({ isThere }) => isThere);

	/** What a screen reader offers for the row. A press changes it already, or takes it back. */
	const spokenActions = () =>
		canAct()
			? offeredActions().flatMap(({ name, label: named }) => (name === "change" ? [] : [{ name, label: named }]))
			: undefined;

	const canRemove = () => canAct() && isOfPerson();

	const run = (name: string) => {
		if (name === "sendNow") return properties.onSendNow();

		if (name === "change") return properties.onChange();

		if (name === "remove") return void properties.onRemove();

		properties.onStep(name === "moveUp" ? -1 : 1);
	};

	const markIcon = (): Glyph => {
		if (properties.isEdited) return pencilIcon;

		return properties.isRemoved ? trash2Icon : gripVerticalIcon;
	};

	// The keys belong to the row only while the keyboard is on it.
	let unbind = () => {};

	cleanup(() => {
		unbind();
		properties.onPointer(false);
		properties.onKeyboard(false);
	});

	const act = (name: string) => () => {
		if (name === "remove" ? canRemove() : canAct()) run(name);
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

	const menu = () => queueMenu({ actions: new Set(offeredActions().map(({ name }) => name)), sendNow: sendHint() });

	const hint = () => (text().length > HINT_LENGTH ? `${text().slice(0, HINT_LENGTH)}…` : text());

	const tooltip = (
		<Tooltip
			label={hint()}
			disabled={!isCut() || reorder.held() !== undefined}
			placement="top"
			align="start"
			class={classes().tooltip()}
		/>
	);

	const row = () => (
		<Button
			ref={(element) => stops.keep(identifier, element)}
			focusable={stops.isCurrent(identifier)}
			accessibilityLabel={label()}
			accessibilityDescription={properties.isEdited ? t("queue.edit.title") : undefined}
			accessibilityActions={spokenActions()}
			tooltip={tooltip}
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
			<View class={classes().mark()} style={besideLine(20)}>
				<If when={properties.isSending} else={<Icon glyph={markIcon()} size={14} class={classes().markIcon()} />}>
					<View testID="sendingQueued" class={classes().sending()} />
				</If>
			</View>
			<If when={images().length > 0}>
				<View class={classes().images()} style={besideLine(20)}>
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
			<If when={writer()}>{(title) => <Text class={classes().writer()}>{title()}</Text>}</If>
			<CutText
				text={line()}
				lines={1} // The others have the room once they show.
				largeLines={properties.isAlone ? 2 : 1}
				class={classes().text()}
				onCutChange={(cut) => isCut.set(cut)}
			/>
			<CommentCount count={comments()} />
			<If when={note()}>{(words) => <Text class={classes().note()}>{words()}</Text>}</If>
		</Button>
	);

	const buttons = () => (
		<View class={classes().buttons()}>
			<If when={!properties.hasRoom}>
				<View class={classes().buttonsFade()} style={{ pointerEvents: "none" }} />
			</If>
			<View class={classes().buttonsRow()}>
				<If when={!properties.isRemoved}>
					<QueueButton
						onReference={(element) => stops.keep(identifier, element, "sendNow")}
						focusable={stops.isCurrent(identifier, "sendNow")}
						icon={arrowUpIcon}
						word={sendLabel()}
						label={sendLabel()}
						hint={sendHint()}
						keys={KEYS.sendNow}
						onPress={() => properties.onSendNow()}
					/>
				</If>
				<If when={isOfPerson()}>
					{/* The same button takes it back, so that the keyboard stays on it. */}
					<QueueButton
						onReference={(element) => stops.keep(identifier, element, "remove")}
						focusable={stops.isCurrent(identifier, "remove")}
						icon={properties.isRemoved ? undo2Icon : xIcon}
						word={properties.isRemoved ? t("queue.putBack") : undefined}
						label={t(properties.isRemoved ? "queue.putBack" : "queue.remove")}
						hint={properties.isRemoved ? t("queue.restore") : undefined}
						keys={properties.isRemoved ? KEYS.change : KEYS.remove}
						onPress={() => (properties.isRemoved ? properties.onRestore() : void properties.onRemove())}
					/>
				</If>
			</View>
		</View>
	);

	const follow = {
		onResponderMove: reorder.move,
		onResponderRelease: reorder.release,
		onResponderTerminate: reorder.letGo,
	};

	return (
		<View
			testID="queuedPrompt"
			accessibilityElementsHidden={properties.isGone}
			class={classes().base()}
			style={{ translate: [0, reorder.offset(identifier)] }}
			// A finger scrolls the list, so there only the grip moves a row.
			panActivation={platform.desktop && canMove() ? { activeOffsetY: DRAG_DISTANCE } : undefined}
			onResponderGrant={(event) => {
				reorder.take(identifier, event);

				return true;
			}}
			{...follow}
			onLayout={({ bounds }) => properties.onPlace(bounds)}
			onMouseEnter={() => {
				hasPointer.set(true);
				properties.onPointer(true);
			}}
			onMouseLeave={() => {
				hasPointer.set(false);
				properties.onPointer(false);
			}}
			onFocusIn={() => {
				hasKeyboard.set(true);
				properties.onKeyboard(true);
				unbind();
				bind();
			}}
			onFocusOut={() => {
				hasKeyboard.set(false);
				properties.onKeyboard(false);
				unbind();
			}}
		>
			<If
				when={!platform.desktop}
				else={
					<View class={classes().line()}>
						{row()}
						<If when={showsButtons()}>{buttons()}</If>
						{properties.toggle}
					</View>
				}
			>
				<SwipedRow
					action={
						canRemove()
							? {
									name: "removeQueued",
									label: t("queue.remove"),
									icon: trash2Icon,
									tone: "destructive",
									run: properties.onRemove,
								}
							: undefined
					}
					isOpen={properties.isOpen}
					onOpenChange={properties.onOpenChange}
				>
					<View class={classes().sheet()}>
						<View class={classes().menu()}>
							<ContextMenu
								disabled={!canAct() || properties.isOpen}
								items={menu()}
								trigger={row()}
								onSelect={({ id }) => run(id)}
							/>
						</View>
						<If when={showsButtons()}>{buttons()}</If>
						{properties.toggle}
						<If when={canMove()}>
							<View
								testID="grip"
								class={classes().grip()}
								style={{ height: growing(20) + 24 }}
								panActivation={{ activeOffsetY: GRIP_DISTANCE }}
								onResponderGrant={(event) => {
									Haptics.impact("light");
									reorder.take(identifier, event);

									return true;
								}}
								{...follow}
							/>
						</If>
					</View>
				</SwipedRow>
			</If>
			<If when={properties.isAlone && properties.count > 1}>
				{/* The order of the others shows only with them. The button beside the text says so to everybody else. */}
				<Button
					focusable={false}
					accessibilityElementsHidden
					class={classes().openingGrip()}
					onPress={() => properties.onOpenAll()}
				/>
			</If>
		</View>
	);
}
