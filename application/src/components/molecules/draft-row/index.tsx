import type { DraftRow as Draft } from "../../../sessions/draft-rows";
import type { ViewRef } from "nsh";

import { Icon } from "@jade/components/icon";
import { SingleLine } from "@jade/components/single-line";
import { Tooltip } from "@jade/components/tooltip";
import { pencilIcon, trash2Icon, undo2Icon } from "@jade/icons";
import { cleanup, keymap, signal, Text, View } from "nsh";
import { Button, ContextMenu, MenuItem } from "nsh/base";
import { t } from "nsh/i18n";

import { nameAgent } from "../../../sessions/agents";
import { nameProject } from "../../../sessions/state";
import { AgentMark } from "../../atoms/agent-mark";
import { ProjectMark } from "../../atoms/project-mark";
import { sessionRowClasses } from "../session-row/classes";
import { draftRowClasses } from "./classes";

type DraftRowProperties = {
	draft: Draft;
	selected: boolean;

	/** The session starts now, so it is too late to delete it. */
	isStarting: boolean;

	/** Whether Tab stops at the row, and at the button in it. */
	focusable: boolean;
	buttonFocusable: boolean;

	/** Takes the element of the row, such as to bring it in sight, and that of its button. */
	ref: (element: ViewRef) => void;
	buttonRef: (element: ViewRef) => void;

	onPress: () => void;
	onDelete: () => void;
	onRestore: () => void;
};

/**
 * A session in the list that was not sent, which its pencil says. It is deleted from the menu of the row, with Delete, or
 * with the button that shows under the pointer and with the keyboard. The row stays then, and its button brings the draft
 * back.
 */
export function DraftRow(properties: DraftRowProperties) {
	const cutProject = signal(false);
	const cutTitle = signal(false);
	const cutHost = signal(false);

	const hasPointer = signal(false);
	const hasKeyboard = signal(false);

	const project = () => nameProject(properties.draft.project);
	const isDeleted = () => properties.draft.isDeleted;
	const classes = () => draftRowClasses();

	const look = () =>
		sessionRowClasses({
			selected: properties.selected,
			withoutProject: properties.draft.project === undefined,
			left: isDeleted(),
		});

	/** What the button does. A new session without anything in it goes by itself. */
	const action = () => {
		if (isDeleted()) return { label: t("draftRow.restore"), icon: undo2Icon, run: properties.onRestore };

		if (!properties.draft.isWritten || properties.isStarting) return undefined;

		return { label: t("draftRow.delete"), icon: trash2Icon, run: properties.onDelete };
	};

	const shownAction = () => (isDeleted() || hasPointer() || hasKeyboard() ? action() : undefined);

	// Apart from the others, as in the row of a session.
	const underButton = () => sessionRowClasses({ left: isDeleted(), showsButton: shownAction() !== undefined });

	const state = () => {
		if (isDeleted()) return t("draftRow.deleted");

		return properties.draft.isWritten ? t("sessionRow.draft") : undefined;
	};

	const label = () => {
		const { title, agent, host } = properties.draft;
		const named = state();
		const name = named === undefined ? title : t("sessionRow.withState", { name: title, state: named });

		return t("sessionRow.label", { name, project: project(), agent: nameAgent(agent), host });
	};

	const hint = () => {
		const { title, host } = properties.draft;
		const names = cutProject() || cutTitle() || cutHost() ? [title, `${project()} · ${host}`] : [];

		return [...names, ...(isDeleted() ? [] : [state()])].filter(Boolean).join("\n");
	};

	const deleteIt = () => {
		if (!isDeleted()) action()?.run();
	};

	// Delete belongs to the row only while the keyboard is on it.
	let unbind = () => {};

	cleanup(() => unbind());

	return (
		<View
			class={look().base()}
			onFocusIn={() => {
				hasKeyboard.set(true);
				unbind = keymap.bind({ backspace: deleteIt, delete: deleteIt });
			}}
			onFocusOut={() => {
				hasKeyboard.set(false);
				unbind();
			}}
			onMouseEnter={() => hasPointer.set(true)}
			onMouseLeave={() => hasPointer.set(false)}
		>
			<ContextMenu
				popupClass={classes().menu()}
				popupEndingClass={classes().menuEnding()}
				disabled={action() === undefined}
				trigger={
					<Button
						ref={properties.ref}
						testID="draftRow"
						selected={properties.selected}
						focusable={properties.focusable}
						accessibilityLabel={label()}
						accessibilityActions={(() => {
							const shown = action();

							return shown && [{ name: "change", label: shown.label }];
						})()}
						tooltip={<Tooltip placement="right" label={hint()} disabled={hint() === ""} class={look().whole()} />}
						class={look().session()}
						onPress={properties.onPress}
						onAccessibilityAction={() => action()?.run()}
					>
						<View class={look().heading()}>
							<ProjectMark project={properties.draft.project} />
							<SingleLine text={project()} class={look().project()} onCutChange={(isCut) => cutProject.set(isCut)} />
							<If when={isDeleted()}>
								<Text class={underButton().age()}>{t("draftRow.deleted")}</Text>
							</If>
							<If when={properties.draft.isWritten && !isDeleted()}>
								<View class={underButton().marks()}>
									<Icon glyph={pencilIcon} size={12} class={look().draft()} />
								</View>
							</If>
						</View>
						<SingleLine
							text={properties.draft.title}
							class={look().title()}
							onCutChange={(isCut) => cutTitle.set(isCut)}
						/>
						<View class={look().details()}>
							<SingleLine
								text={properties.draft.host}
								class={look().host()}
								onCutChange={(isCut) => cutHost.set(isCut)}
							/>
							<AgentMark agent={properties.draft.agent} />
						</View>
					</Button>
				}
			>
				<If when={action()}>
					{(shown) => (
						<MenuItem class={classes().menuItem()} onSelect={() => shown().run()}>
							<Icon glyph={shown().icon} size={14} class={classes().menuIcon()} />
							<Text class={classes().menuText()}>{shown().label}</Text>
						</MenuItem>
					)}
				</If>
			</ContextMenu>
			<If when={shownAction()}>
				{(shown) => (
					<Button
						ref={properties.buttonRef}
						focusable={properties.buttonFocusable}
						accessibilityLabel={shown().label}
						tooltip={<Tooltip placement="right" label={shown().label} />}
						class={look().button()}
						onPress={() => shown().run()}
					>
						<Icon glyph={shown().icon} size={14} />
					</Button>
				)}
			</If>
		</View>
	);
}
