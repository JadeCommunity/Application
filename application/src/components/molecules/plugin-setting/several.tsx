import type { ControlProperties } from "./properties";
import type { ArgumentRow, VariableRow } from "./rows";
import type { InputRef, JSX, ViewRef } from "nsh";

import { Button } from "@jade/components/button";
import { IconButton } from "@jade/components/icon-button";
import { SegmentedList, SegmentedListContent, SegmentedListItem } from "@jade/components/segmented-list";
import { TextField } from "@jade/components/text-field";
import { eyeIcon, eyeOffIcon, undo2Icon, xIcon } from "@jade/icons";
import { cleanup, computed, platform, signal, Text, View } from "nsh";
import { t } from "nsh/i18n";

import { createDraft } from "../../../plugins/draft";
import { pluginSettingClasses } from "./classes";
import { canReset } from "./properties";
import {
	argumentRow,
	argumentRows,
	argumentsOf,
	sameArguments,
	sameVariables,
	variableProblem,
	variableRow,
	variableRows,
	variablesOf,
	withoutRow,
	withoutRows,
	withRemovedRows,
	withRow,
} from "./rows";

type SeveralProperties<Edited> = {
	/** The title of the setting. */
	label: string;

	describedBy?: ViewRef | null;
	rows: Edited[];

	/** What the button that starts another row does. */
	addLabel: string;

	canReset: boolean;

	/** Whether the rows hold something else than the host has. */
	isChanged: boolean;

	/** Draws the fields of a row. The position is that among the rows that the host gets, and `ref` takes the first field. */
	children: (row: () => Edited, position: () => number, ref: (input: InputRef) => void) => JSX.Element;

	/** What the button that takes a row away does, and the one in its place after that. */
	removeLabel: (row: Edited, position: number) => string;
	bringBackLabel: (row: Edited) => string;

	/** What stands in the place of a row that went away: what it held, as far as it is no secret, and that it went. */
	removedName: (row: Edited) => string;
	removedText: string;

	/** Gives the new row. */
	onAdd: () => Edited;

	/** The person changes which rows there are. */
	onRowsChange: (rows: Edited[]) => void;

	/** The keyboard left a row. */
	onLeave: () => void;

	onReset: (shown: Edited[]) => void;
};

/**
 * The rows of a setting that holds several values, with the buttons that add and take away one. What the person takes away
 * can be a secret that is nowhere else, so its row stays until they leave the page, and the same button brings it back.
 */
function Several<Edited extends ArgumentRow | VariableRow>(properties: SeveralProperties<Edited>) {
	const classes = () => pluginSettingClasses({ touch: !platform.desktop });
	const inputs = new Map<number, InputRef>();
	const addButton = signal<ViewRef>();
	const isBroughtBack = signal(false);
	let resetButton: ViewRef | undefined;

	// The row is there once the handler of the press ends.
	const add = () => {
		const { identifier } = properties.onAdd();

		queueMicrotask(() => inputs.get(identifier)?.focus());
	};

	// The keyboard stays on the button, which takes back what it did. A row that nobody filled goes away with it.
	const toggle = (row: Edited, button: ViewRef | undefined) => {
		const rows = row.isRemoved ? withRow(properties.rows, row.identifier) : withoutRow(properties.rows, row);

		properties.onRowsChange(rows);
		(rows.length < properties.rows.length ? addButton() : button)?.focus();
	};

	const positionOf = (row: Edited) =>
		properties.rows.filter(({ isRemoved }) => !isRemoved).findIndex(({ identifier }) => identifier === row.identifier) +
		1;

	const bringAllBack = () => {
		isBroughtBack.set(true);
		properties.onRowsChange(withRow(properties.rows));
	};

	/** The button for all rows: the default, which takes them away, or what brings them back after that. */
	const resets = () => {
		// The button stays while the host takes what came back, and the keyboard with it.
		if (properties.canReset || (isBroughtBack() && properties.isChanged))
			return { label: t("settings.plugins.reset"), run: () => properties.onReset(withoutRows(properties.rows)) };

		return properties.rows.some(({ isRemoved }) => isRemoved)
			? { label: t("settings.plugins.bringAllBack"), run: bringAllBack }
			: undefined;
	};

	const rows = () => (
		<Each of={properties.rows} key={(row) => row.identifier}>
			{(row) => {
				const { identifier } = row();
				let button: ViewRef | undefined;
				let leaving: ReturnType<typeof setTimeout> | undefined;

				cleanup(() => {
					clearTimeout(leaving);
					inputs.delete(identifier);
				});

				const content = (
					<View
						class={classes().row()}
						onFocusIn={() => clearTimeout(leaving)}
						onFocusOut={() => {
							// The keyboard can go on to another field of the same row.
							leaving = setTimeout(properties.onLeave, 0);
						}}
					>
						<If
							when={row().isRemoved}
							else={properties.children(
								row,
								() => positionOf(row()),
								(input) => inputs.set(identifier, input),
							)}
						>
							<View class={classes().removed()}>
								<Text class={classes().removedName()}>{properties.removedName(row())}</Text>
								<Text class={classes().note()}>{properties.removedText}</Text>
							</View>
						</If>
						<IconButton
							ref={(element) => (button = element)}
							icon={row().isRemoved ? undo2Icon : xIcon}
							label={
								row().isRemoved ? properties.bringBackLabel(row()) : properties.removeLabel(row(), positionOf(row()))
							}
							tooltipAlign="end"
							onPress={() => toggle(row(), button)}
						/>
					</View>
				);

				return platform.desktop ? content : <SegmentedListContent>{content}</SegmentedListContent>;
			}}
		</Each>
	);

	const reset = (run: () => void) => {
		run();
		resetButton?.focus();
	};

	// A phone has the rows in a list of their own, and under them what a press does.
	if (!platform.desktop)
		return (
			<SegmentedList label={properties.label}>
				{rows()}
				<SegmentedListItem
					ref={(button) => addButton.set(button)}
					title={properties.addLabel}
					tone="accent"
					onPress={add}
				/>
				<If when={resets()}>
					{(button) => (
						<SegmentedListItem
							ref={(element) => (resetButton = element)}
							title={button().label}
							tone="accent"
							onPress={() => reset(button().run)}
						/>
					)}
				</If>
			</SegmentedList>
		);

	return (
		<View
			role="group"
			accessibilityLabel={properties.label}
			accessibilityDescribedBy={properties.describedBy}
			class={classes().several()}
		>
			<If when={properties.rows.length > 0}>
				<View class={classes().rows()}>{rows()}</View>
			</If>
			<View class={classes().buttons()}>
				<Button ref={(button) => addButton.set(button)} label={properties.addLabel} onPress={add} />
				<If when={resets()}>
					{(button) => (
						<Button
							ref={(element) => (resetButton = element)}
							label={button().label}
							onPress={() => reset(button().run)}
						/>
					)}
				</If>
			</View>
		</View>
	);
}

/** The arguments of an agent, each in a field of its own, so that a blank in one needs no quotes. */
export function ArgumentsControl(properties: ControlProperties<"arguments">) {
	const classes = () => pluginSettingClasses({ touch: !platform.desktop });
	const saved = computed(() => argumentRows(properties.setting.control.value));

	const draft = createDraft<ArgumentRow[]>({
		saved,
		take: properties.takeDraft,
		fallback: () => [],
		equals: sameArguments,
		discard: withRemovedRows,
		send: (rows) => properties.onChange(rows && { type: "arguments", value: argumentsOf(rows) }),
		onProblem: properties.onProblem,
	});

	return (
		<Several<ArgumentRow>
			label={properties.label}
			describedBy={properties.describedBy}
			rows={draft.value()}
			addLabel={t("settings.plugins.arguments.add")}
			canReset={canReset(properties.setting)}
			isChanged={draft.isChanged()}
			removeLabel={(_row, position) => t("settings.plugins.arguments.remove", { position })}
			onAdd={() => {
				const row = argumentRow();
				draft.write([...draft.value(), row]);

				return row;
			}}
			bringBackLabel={({ text }) => t("settings.plugins.arguments.bringBack", { text })}
			removedName={({ text }) => text}
			removedText={t("settings.plugins.arguments.removed")}
			onRowsChange={(rows) => {
				draft.write(rows);
				draft.commit();
			}}
			onLeave={draft.commit}
			onReset={draft.reset}
		>
			{(row, position, ref) => (
				<TextField
					ref={ref}
					verbatim
					label={t("settings.plugins.arguments.label", { position: position() })}
					value={row().text}
					class={classes().rowField()}
					onChange={(text) =>
						draft.write(
							draft.value().map((other) => (other.identifier === row().identifier ? { ...other, text } : other)),
						)
					}
					onSubmit={draft.commit}
					onEscape={draft.isChanged() ? draft.discard : undefined}
				/>
			)}
		</Several>
	);
}

type RevealProperties = {
	/** The name of the variable. */
	name: string;

	revealed: boolean;
	onChange: (revealed: boolean) => void;
};

/** Shows the value of a variable, which can be a secret, or hides it again. */
export function Reveal(properties: RevealProperties) {
	const classes = () => pluginSettingClasses({ touch: !platform.desktop });

	const label = () => {
		const name = properties.name.trim() || t("settings.plugins.variables.unnamed");

		return t(properties.revealed ? "settings.plugins.variables.hide" : "settings.plugins.variables.show", { name });
	};

	return (
		<IconButton
			icon={properties.revealed ? eyeOffIcon : eyeIcon}
			label={label()}
			// The bubble would hang outside of the window.
			tooltipAlign="end"
			class={classes().reveal()}
			onPress={() => properties.onChange(!properties.revealed)}
		/>
	);
}

/** The variables of an agent. A value can be a secret, so it stays hidden until the person asks to see it. */
export function VariablesControl(properties: ControlProperties<"variables">) {
	const classes = () => pluginSettingClasses({ touch: !platform.desktop });
	const saved = computed(() => variableRows(properties.setting.control.value));

	const draft = createDraft<VariableRow[]>({
		saved,
		take: properties.takeDraft,
		fallback: () => [],
		equals: sameVariables,
		discard: withRemovedRows,
		check: (rows) => rows.map((row) => variableProblem(row, rows)).find((problem) => problem !== undefined),
		send: (rows) =>
			properties.onChange(
				rows && {
					type: "variables",
					value: Object.fromEntries(variablesOf(rows).map(({ name, value }) => [name, value])),
				},
			),
		onProblem: properties.onProblem,
	});

	const change = (changed: VariableRow, changes: Partial<VariableRow>) =>
		draft.write(draft.value().map((row) => (row.identifier === changed.identifier ? { ...row, ...changes } : row)));

	const nameOf = (row: VariableRow) => row.name.trim() || t("settings.plugins.variables.unnamed");

	return (
		<Several<VariableRow>
			label={properties.label}
			describedBy={properties.describedBy}
			rows={draft.value()}
			addLabel={t("settings.plugins.variables.add")}
			canReset={canReset(properties.setting)}
			isChanged={draft.isChanged()}
			removeLabel={(row) => t("settings.plugins.variables.remove", { name: nameOf(row) })}
			onAdd={() => {
				const row = variableRow();
				draft.write([...draft.value(), row]);

				return row;
			}}
			bringBackLabel={(row) => t("settings.plugins.variables.bringBack", { name: nameOf(row) })}
			removedName={nameOf}
			removedText={t("settings.plugins.variables.removed")}
			onRowsChange={(rows) => {
				draft.write(rows);
				draft.commit();
			}}
			onLeave={draft.commit}
			onReset={draft.reset}
		>
			{(row, _position, ref) => {
				const revealed = signal(false);

				return (
					<View class={classes().variable()}>
						<TextField
							ref={ref}
							verbatim
							label={t("settings.plugins.variables.name")}
							placeholder={t("settings.plugins.variables.name")}
							value={row().name}
							invalid={draft.hasProblem() && variableProblem(row(), draft.value()) !== undefined}
							class={classes().variableField()}
							onChange={(name) => change(row(), { name })}
							onSubmit={draft.commit}
							onEscape={draft.isChanged() ? draft.discard : undefined}
						/>
						<TextField
							verbatim
							masked={!revealed()}
							label={t("settings.plugins.variables.value", { name: nameOf(row()) })}
							placeholder={t("settings.plugins.variables.valuePlaceholder")}
							value={row().value}
							end={<Reveal name={row().name} revealed={revealed()} onChange={(shown) => revealed.set(shown)} />}
							class={classes().variableField()}
							onChange={(value) => change(row(), { value })}
							onSubmit={draft.commit}
							onEscape={draft.isChanged() ? draft.discard : undefined}
						/>
					</View>
				);
			}}
		</Several>
	);
}
