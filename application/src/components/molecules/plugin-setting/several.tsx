import type { ControlProperties } from "./properties";
import type { ArgumentRow, VariableRow } from "./rows";
import type { InputRef, JSX, ViewRef } from "nsh";

import { Button } from "@jade/components/button";
import { IconButton } from "@jade/components/icon-button";
import { TextField } from "@jade/components/text-field";
import { eyeIcon, eyeOffIcon, xIcon } from "@jade/icons";
import { cleanup, computed, platform, signal, View } from "nsh";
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
	variablesOf,
} from "./rows";

type SeveralProperties<Row> = {
	/** The title of the setting. */
	label: string;

	describedBy?: ViewRef | null;
	rows: Row[];

	/** What the button that starts another row does. */
	addLabel: string;

	canReset: boolean;

	/** Draws the fields of a row. `ref` takes the first one. */
	children: (row: () => Row, position: () => number, ref: (input: InputRef) => void) => JSX.Element;

	/** What the button that takes a row away does. */
	removeLabel: (row: Row, position: number) => string;

	/** Gives the new row. */
	onAdd: () => Row;

	onRemove: (row: Row) => void;

	/** The keyboard left a row. */
	onLeave: () => void;

	onReset: () => void;
};

/** The rows of a setting that holds several values, with the buttons that add and take away one. */
function Several<Row extends { identifier: number }>(properties: SeveralProperties<Row>) {
	const classes = () => pluginSettingClasses({ touch: !platform.desktop });
	const inputs = new Map<number, InputRef>();
	const addButton = signal<ViewRef>();

	// The row is there once the handler of the press ends.
	const add = () => {
		const { identifier } = properties.onAdd();

		queueMicrotask(() => inputs.get(identifier)?.focus());
	};

	// What had the keyboard goes away with the press.
	const remove = (row: Row) => {
		properties.onRemove(row);
		addButton()?.focus();
	};

	const reset = () => {
		properties.onReset();
		addButton()?.focus();
	};

	return (
		<View
			role="group"
			accessibilityLabel={properties.label}
			accessibilityDescribedBy={properties.describedBy}
			class={classes().several()}
		>
			<If when={properties.rows.length > 0}>
				<View class={classes().rows()}>
					<Each of={properties.rows} key={(row) => row.identifier}>
						{(row, index) => {
							const { identifier } = row();
							let leaving: ReturnType<typeof setTimeout> | undefined;

							cleanup(() => {
								clearTimeout(leaving);
								inputs.delete(identifier);
							});

							return (
								<View
									class={classes().row()}
									onFocusIn={() => clearTimeout(leaving)}
									onFocusOut={() => {
										// The keyboard can go on to another field of the same row.
										leaving = setTimeout(properties.onLeave, 0);
									}}
								>
									{properties.children(
										row,
										() => index() + 1,
										(input) => inputs.set(identifier, input),
									)}
									<IconButton
										icon={xIcon}
										label={properties.removeLabel(row(), index() + 1)}
										tooltipAlign="end"
										onPress={() => remove(row())}
									/>
								</View>
							);
						}}
					</Each>
				</View>
			</If>
			<View class={classes().buttons()}>
				<Button ref={(button) => addButton.set(button)} label={properties.addLabel} onPress={add} />
				<If when={properties.canReset}>
					<Button label={t("settings.plugins.reset")} onPress={reset} />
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
		send: (rows) => properties.onChange(rows && { kind: "arguments", value: argumentsOf(rows) }),
		onProblem: properties.onProblem,
	});

	return (
		<Several<ArgumentRow>
			label={properties.label}
			describedBy={properties.describedBy}
			rows={draft.value()}
			addLabel={t("settings.plugins.arguments.add")}
			canReset={canReset(properties.setting)}
			removeLabel={(_row, position) => t("settings.plugins.arguments.remove", { position })}
			onAdd={() => {
				const row = argumentRow();
				draft.write([...draft.value(), row]);

				return row;
			}}
			onRemove={(removed) => {
				draft.write(draft.value().filter((row) => row.identifier !== removed.identifier));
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
	const saved = computed(() => properties.setting.control.value.map(variableRow));
	const hasProblem = signal(false);

	const draft = createDraft<VariableRow[]>({
		saved,
		take: properties.takeDraft,
		fallback: () => [],
		equals: sameVariables,
		check: (rows) => rows.map((row) => variableProblem(row, rows)).find((problem) => problem !== undefined),
		send: (rows) => properties.onChange(rows && { kind: "variables", value: variablesOf(rows) }),
		onProblem: (problem) => {
			hasProblem.set(problem !== undefined);
			properties.onProblem(problem);
		},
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
			removeLabel={(row) => t("settings.plugins.variables.remove", { name: nameOf(row) })}
			onAdd={() => {
				const row = variableRow();
				draft.write([...draft.value(), row]);

				return row;
			}}
			onRemove={(removed) => {
				draft.write(draft.value().filter((row) => row.identifier !== removed.identifier));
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
							invalid={hasProblem() && variableProblem(row(), draft.value()) !== undefined}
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
