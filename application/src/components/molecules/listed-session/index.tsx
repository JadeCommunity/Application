import type { UnstartedSession } from "../../../sessions/session";
import type { Stops } from "../../stops";
import type { Glyph } from "@jade/icons";
import type { Accessor, JSX } from "nsh";

import { Icon } from "@jade/components/icon";
import { SingleLine } from "@jade/components/single-line";
import { Tooltip } from "@jade/components/tooltip";
import { cleanup, computed, keymap, platform, signal, View } from "nsh";
import { Button } from "nsh/base";
import { t } from "nsh/i18n";

import { nameAgent } from "../../../sessions/agents";
import { lookOf, nameProject } from "../../../sessions/state";
import { AgentMark } from "../../atoms/agent-mark";
import { CutText } from "../../atoms/cut-text";
import { OpeningArrow } from "../../atoms/opening-arrow";
import { ProjectMark } from "../../atoms/project-mark";
import { growing, isTextLarge } from "../../text-size";
import { listedSessionClasses } from "./classes";

/** How far around the fold a finger can press it, in points: 44 in both ways, inside of its row. */
const FOLD_TOUCH = { top: 16, right: 16, bottom: 4, left: 4 };

/** The last line of a row, in points, whose start has the arrow. */
const LAST_LINE = 18;

type Look = ReturnType<typeof listedSessionClasses>;

/** What the button of a row is called for the arrows. */
export const ROW_BUTTON = "button";

/** The place of a row among those that the keyboard goes through. */
export type RowStop = {
	/** What names it among the stops of its list. */
	stop: string;

	stops: Stops;
};

type ListedSessionProperties = RowStop & {
	session: UnstartedSession;
	selected: boolean;

	/** Whether only the row is left where the session was. It is gray, and its button shows at all times. */
	left: boolean;

	/** What the place of the row and its look say. Screen readers have it after the title. */
	state?: string;

	/** What its marks mean, for screen readers and in the tooltip. */
	notes: readonly string[];

	/** What stands in the place of the host: how many go on under the session, or where it works. */
	summary?: string;

	/** Whether those under it show, and what shows them or puts them away. */
	fold?: { isOpen: boolean; onChange: (isOpen: boolean) => void };

	/** What stands after the name of the project, with the classes for what the button takes the place of. */
	marks: (look: Accessor<Look>) => JSX.Element;

	/** The lines that changed, and what they are for screen readers. */
	changes?: JSX.Element;
	changesLabel?: string;

	/** What the button does. Screen readers have it as an action of the row. */
	action?: { label: string; icon: Glyph; run: () => void };

	/** What keys do while the row has the keyboard. */
	keys?: Record<string, () => void>;

	/** Puts what opens the session into something, such as its menu. */
	around?: (session: () => JSX.Element) => JSX.Element;

	testID?: string;
	onPress: () => void;
};

/**
 * A row of the list of sessions, for one that was sent or not. A tooltip shows its names in full when one is cut, and says
 * what its marks are. Its button shows under the pointer and while the row has the keyboard, in the place of the marks at
 * the end of the first line.
 */
export function ListedSession(properties: ListedSessionProperties) {
	const { stop, stops } = properties;

	// Its own value, so that a move of the keyboard draws again only the rows that it leaves and reaches.
	const isStop = computed(() => stops.isCurrent(stop));

	const cutProject = signal(false);
	const cutTitle = signal(false);
	const cutHost = signal(false);

	const hasPointer = signal(false);
	const hasKeyboard = signal(false);

	const project = () => nameProject(properties.session.project);
	const shownAction = () => (properties.left || hasPointer() || hasKeyboard() ? properties.action : undefined);

	const look = () =>
		listedSessionClasses({
			withoutProject: properties.session.project === undefined,
			left: properties.left,
			folds: properties.fold !== undefined,
			showsButton: shownAction() !== undefined,
		});

	const label = () => {
		const { title, agent, host } = properties.session;
		const states = [properties.state, properties.summary, ...properties.notes].filter((state) => state !== undefined);
		let name = title;

		for (const state of states) name = t("sessionRow.withState", { name, state });

		return t("sessionRow.label", { name, project: project(), agent: nameAgent(agent), host });
	};

	const hint = () => {
		const { title, host } = properties.session;
		const names = cutProject() || cutTitle() || cutHost() ? [title, `${project()} · ${host}`] : [];

		return [...names, ...properties.notes].join("\n");
	};

	// The keys belong to the row only while the keyboard is on it.
	let unbind = () => {};

	cleanup(() => unbind());

	// Under the row it would cover the next one.
	const tooltip = <Tooltip placement="right" label={hint()} disabled={hint() === ""} class={look().whole()} />;

	const session = () => (
		<Button
			ref={(element) => stops.keep(stop, element)}
			testID={properties.testID}
			selected={properties.selected}
			focusable={isStop()}
			accessibilityLabel={label()}
			accessibilityDescription={properties.changesLabel}
			accessibilityActions={properties.action && [{ name: "action", label: properties.action.label }]}
			tooltip={tooltip}
			class={look().session()}
			onPress={properties.onPress}
			onAccessibilityAction={() => properties.action?.run()}
		>
			<View class={look().heading()}>
				<ProjectMark project={lookOf(properties.session)} />
				<SingleLine text={project()} class={look().project()} onCutChange={(isCut) => cutProject.set(isCut)} />
				{properties.marks(look)}
			</View>
			<CutText
				text={properties.session.title}
				lines={2}
				largeLines={4}
				class={look().title()}
				onCutChange={(isCut) => cutTitle.set(isCut)}
			/>
			<View class={look().details()}>
				<CutText
					text={properties.summary ?? properties.session.host}
					lines={1}
					largeLines={2}
					class={look().host()}
					onCutChange={(isCut) => cutHost.set(isCut)}
				/>
				<If when={!isTextLarge()}>{properties.changes}</If>
				<AgentMark agent={properties.session.agent} />
			</View>
			<If when={isTextLarge() && properties.changesLabel !== undefined}>
				<View class={look().details()}>{properties.changes}</View>
			</If>
		</Button>
	);

	return (
		<View
			class={look().base()}
			onFocusIn={() => {
				hasKeyboard.set(true);

				if (properties.keys) unbind = keymap.bind(properties.keys);
			}}
			onFocusOut={() => {
				hasKeyboard.set(false);
				unbind();
			}}
			onMouseEnter={() => hasPointer.set(true)}
			onMouseLeave={() => hasPointer.set(false)}
		>
			{properties.around ? properties.around(session) : session()}
			<If when={properties.fold}>
				{(fold) => {
					const foldLabel = () => t(fold().isOpen ? "started.fold" : "started.unfold");
					const foldTooltip = <Tooltip placement="right" label={foldLabel()} />;

					return (
						<Button
							testID="foldStarted"
							// The arrows to the right and to the left do the same from the row.
							focusable={false}
							expanded={fold().isOpen}
							accessibilityLabel={foldLabel()}
							tooltip={foldTooltip}
							hitSlop={platform.desktop ? undefined : FOLD_TOUCH}
							class={look().fold()}
							style={platform.desktop ? undefined : { bottom: growing(LAST_LINE) / 2 - 5 }}
							onPress={() => fold().onChange(!fold().isOpen)}
						>
							<OpeningArrow isOpen={fold().isOpen} />
						</Button>
					);
				}}
			</If>
			<If when={shownAction()}>
				{(shown) => {
					const buttonTooltip = <Tooltip placement="right" label={shown().label} />;

					return (
						<Button
							ref={(element) => stops.keep(stop, element, ROW_BUTTON)}
							focusable={stops.isCurrent(stop, ROW_BUTTON)}
							accessibilityLabel={shown().label}
							tooltip={buttonTooltip}
							class={look().button()}
							onPress={() => shown().run()}
						>
							<Icon glyph={shown().icon} size={14} />
						</Button>
					);
				}}
			</If>
		</View>
	);
}
