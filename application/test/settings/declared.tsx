import type { Setting, SettingControlProperties } from "../../src/settings/pages";
import type { JSX } from "nsh";

import { Select } from "@jade/components/select";
import { signal } from "nsh";
import { Input, NumberInput, Switch } from "nsh/base";

/** A setting as the manifest of a plugin declares it (D-0085). */
type DeclaredSetting = { title: string; description: string } & (
	| { type: "text"; default: string; choices?: { value: string; label: string }[] }
	| { type: "number" | "integer"; default: number }
	| { type: "boolean"; default: boolean }
);

/** One setting of each type that a plugin can declare. */
export const declaredSettings: DeclaredSetting[] = [
	{ title: "Program", description: "The command that starts the agent.", type: "text", default: "claude" },
	{
		title: "Permissions",
		description: "What the agent does before it changes a file.",
		type: "text",
		default: "ask",
		choices: [
			{ value: "ask", label: "Ask first" },
			{ value: "accept", label: "Accept" },
		],
	},
	{ title: "Temperature", description: "How much the answers vary.", type: "number", default: 0.5 },
	{ title: "Turns", description: "The agent stops after this many.", type: "integer", default: 20 },
	{ title: "Telemetry", description: "Sends how long each turn took.", type: "boolean", default: true },
];

/** The setting of a page for a declared one: its texts as they are, and the control of its type. */
export function settingOf(declared: DeclaredSetting): Setting {
	return {
		title: () => declared.title,
		description: () => declared.description,
		options: () => (declared.type === "text" ? (declared.choices ?? []).map((choice) => choice.label) : []),
		control: (properties) => drawControl(declared, properties),
	};
}

function drawControl(declared: DeclaredSetting, properties: SettingControlProperties): JSX.Element {
	switch (declared.type) {
		case "text": {
			const value = signal(declared.default);
			const { choices } = declared;

			if (choices)
				return (
					<Select
						label={properties.label}
						describedBy={properties.describedBy}
						options={choices.map((choice) => ({ value: choice.value, title: choice.label }))}
						value={value()}
						onChange={(chosen) => value.set(chosen)}
					/>
				);

			return (
				<Input
					accessibilityLabel={properties.label}
					accessibilityDescribedBy={properties.describedBy}
					value={value()}
					onChange={(event) => value.set(event.value)}
				/>
			);
		}
		case "number":
		case "integer": {
			const value = signal<number | null>(declared.default);

			return (
				<NumberInput
					accessibilityLabel={properties.label}
					accessibilityDescribedBy={properties.describedBy}
					value={value()}
					onChange={(event) => value.set(event.value)}
				/>
			);
		}
		case "boolean": {
			const value = signal(declared.default);

			return (
				<Switch
					accessibilityLabel={properties.label}
					accessibilityDescribedBy={properties.describedBy}
					checked={value()}
					onChange={(event) => value.set(event.checked)}
				/>
			);
		}
	}
}
