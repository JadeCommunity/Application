import type { ControlProperties } from "./properties";
import type { JSX, ViewRef } from "nsh";

import { IconButton } from "@jade/components/icon-button";
import { NumberField } from "@jade/components/number-field";
import { Select } from "@jade/components/select";
import { Switch } from "@jade/components/switch";
import { TextField } from "@jade/components/text-field";
import { undo2Icon } from "@jade/icons";
import { platform, signal, View } from "nsh";
import { t } from "nsh/i18n";

import { createDraft } from "../../../plugins/draft";
import { isProgram } from "../../../plugins/names";
import { formatNumber } from "../../../sessions/format";
import { pluginSettingClasses } from "./classes";
import { canReset } from "./properties";

type ResettableProperties = Pick<ControlProperties, "label" | "setting"> & {
	/** The default, as the person reads it. */
	fallback: string;

	onReset: () => void;
	children: JSX.Element;
};

/** A control of one value, with the button that takes back what the person changed. */
function Resettable(properties: ResettableProperties) {
	const classes = () => pluginSettingClasses({ touch: !platform.desktop });

	return (
		<View class={classes().single()}>
			<If when={canReset(properties.setting)}>
				<IconButton
					icon={undo2Icon}
					label={t("settings.plugins.resetTo", { title: properties.label, value: properties.fallback })}
					onPress={properties.onReset}
				/>
			</If>
			{properties.children}
		</View>
	);
}

/** A text in one line, or one of the values that the setting allows. */
export function TextControl(properties: ControlProperties<"text">) {
	const classes = () => pluginSettingClasses({ touch: !platform.desktop });
	const control = () => properties.setting.control;

	// Read once, because a control that is made again loses the keyboard.
	const isChoice = control().choices.length > 0;
	const nameOf = (value: string) => control().choices.find((choice) => choice.value === value)?.label ?? value;
	const hasProblem = signal(false);
	let element: ViewRef | undefined;

	const draft = createDraft<string>({
		saved: () => control().value,
		take: properties.takeDraft,
		fallback: () => control().default,
		check: (value) =>
			isProgram(properties.setting) && value.trim() === "" ? t("settings.plugins.problems.programEmpty") : undefined,
		send: (value) => properties.onChange(value === undefined ? undefined : { kind: "text", value }),
		onProblem: (problem) => {
			hasProblem.set(problem !== undefined);
			properties.onProblem(problem);
		},
	});

	// The button goes away with the change, so the keyboard moves on to the control.
	const reset = () => {
		draft.reset();
		element?.focus();
	};

	return (
		<Resettable
			label={properties.label}
			setting={properties.setting}
			fallback={nameOf(control().default) || t("settings.plugins.empty")}
			onReset={reset}
		>
			{isChoice ? (
				<Select
					ref={(select) => (element = select)}
					label={properties.label}
					describedBy={properties.describedBy}
					options={control().choices.map((choice) => ({ value: choice.value, title: choice.label }))}
					value={draft.value()}
					onChange={(value) => {
						draft.write(value);
						draft.commit();
					}}
				/>
			) : (
				<TextField
					ref={(input) => (element = input)}
					verbatim
					label={properties.label}
					describedBy={properties.describedBy}
					value={draft.value()}
					invalid={hasProblem()}
					class={classes().field()}
					onChange={draft.write}
					onSubmit={draft.commit}
					onEscape={draft.isChanged() ? draft.discard : undefined}
					onBlur={draft.commit}
				/>
			)}
		</Resettable>
	);
}

/** A number, which a setting of the kind `integer` takes only when it is whole. */
export function NumberControl(properties: ControlProperties<"number" | "integer">) {
	const classes = () => pluginSettingClasses({ touch: !platform.desktop });
	const control = () => properties.setting.control;
	const { kind } = control();
	const hasProblem = signal(false);
	let element: Pick<ViewRef, "focus"> | undefined;

	const check = (value: number | null) => {
		if (value === null) return t("settings.plugins.problems.notNumber");

		return kind === "integer" && !Number.isSafeInteger(value) ? t("settings.plugins.problems.notWhole") : undefined;
	};

	/** A step of one is the whole range of a number between 0 and 1, so a small range has smaller steps. */
	const step = () => {
		const { minimum, maximum } = control();
		const range = (maximum ?? Infinity) - (minimum ?? -Infinity);

		return kind === "number" && range <= 10 ? 0.1 : 1;
	};

	const draft = createDraft<number | null>({
		saved: () => control().value,
		take: properties.takeDraft,
		fallback: () => control().default,
		check,
		send: (value) => properties.onChange(value === undefined || value === null ? undefined : { kind, value }),
		onProblem: (problem) => {
			hasProblem.set(problem !== undefined);
			properties.onProblem(problem);
		},
	});

	const reset = () => {
		draft.reset();
		element?.focus();
	};

	return (
		<Resettable
			label={properties.label}
			setting={properties.setting}
			fallback={formatNumber(control().default)}
			onReset={reset}
		>
			<NumberField
				ref={(field) => (element = field)}
				label={properties.label}
				describedBy={properties.describedBy}
				value={draft.value()}
				minimum={control().minimum ?? undefined}
				maximum={control().maximum ?? undefined}
				step={step()}
				invalid={hasProblem()}
				class={classes().number()}
				onChange={draft.write}
				onSubmit={draft.commit}
				onBlur={draft.commit}
			/>
		</Resettable>
	);
}

/** On or off. */
export function BooleanControl(properties: ControlProperties<"boolean">) {
	const control = () => properties.setting.control;
	let element: ViewRef | undefined;

	const draft = createDraft<boolean>({
		saved: () => control().value,
		take: properties.takeDraft,
		fallback: () => control().default,
		send: (value) => properties.onChange(value === undefined ? undefined : { kind: "boolean", value }),
		onProblem: properties.onProblem,
	});

	const reset = () => {
		draft.reset();
		element?.focus();
	};

	return (
		<Resettable
			label={properties.label}
			setting={properties.setting}
			fallback={t(control().default ? "settings.plugins.on" : "settings.plugins.off")}
			onReset={reset}
		>
			<Switch
				ref={(field) => (element = field)}
				label={properties.label}
				describedBy={properties.describedBy}
				checked={draft.value()}
				onChange={(checked) => {
					draft.write(checked);
					draft.commit();
				}}
			/>
		</Resettable>
	);
}
