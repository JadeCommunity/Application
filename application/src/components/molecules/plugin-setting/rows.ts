import type { HostVariable } from "jade-client";

import { t } from "nsh/i18n";

/** One of several values that the person edits, which keeps its field while its text changes. */
type Row = { readonly identifier: number };

export type ArgumentRow = Row & {
	readonly text: string;

	/** Whether it is an empty argument that the host has. Any other empty row is one that nobody filled yet. */
	readonly isKept?: boolean;
};

export type VariableRow = Row & HostVariable;

let rows = 0;

const nextIdentifier = () => {
	rows += 1;

	return rows;
};

export const argumentRow = (text = ""): ArgumentRow => ({ identifier: nextIdentifier(), text });

export const argumentRows = (values: readonly string[]): ArgumentRow[] =>
	values.map((text) => ({ ...argumentRow(text), isKept: text === "" }));

/** The arguments in the rows, without those that nobody filled. */
export const argumentsOf = (edited: readonly ArgumentRow[]): string[] =>
	edited.flatMap(({ text, isKept }) => (text === "" && !isKept ? [] : [text]));

export const variableRow = (variable: HostVariable = { name: "", value: "" }): VariableRow => ({
	identifier: nextIdentifier(),
	...variable,
});

const isBlank = ({ name, value }: HostVariable) => name.trim() === "" && value === "";

/** The variables in the rows by name, as the host keeps them, without those that nobody filled. */
export const variablesOf = (edited: readonly VariableRow[]): HostVariable[] =>
	edited
		.flatMap((row) => (isBlank(row) ? [] : [{ name: row.name.trim(), value: row.value }]))
		.toSorted((one, other) => (one.name < other.name ? -1 : 1));

export const sameArguments = (one: readonly ArgumentRow[], other: readonly ArgumentRow[]): boolean =>
	JSON.stringify(argumentsOf(one)) === JSON.stringify(argumentsOf(other));

export const sameVariables = (one: readonly VariableRow[], other: readonly VariableRow[]): boolean =>
	JSON.stringify(variablesOf(one)) === JSON.stringify(variablesOf(other));

/** Why the host would not take a variable, or nothing. It never holds the value. */
export function variableProblem(row: VariableRow, edited: readonly VariableRow[]): string | undefined {
	if (isBlank(row)) return undefined;

	const name = row.name.trim();

	if (name === "") return t("settings.plugins.problems.nameMissing");

	if (name.includes("=") || name.includes("\0")) return t("settings.plugins.problems.nameInvalid", { name });

	const isTaken = edited.some((other) => other.identifier !== row.identifier && other.name.trim() === name);

	return isTaken ? t("settings.plugins.problems.nameTaken", { name }) : undefined;
}
