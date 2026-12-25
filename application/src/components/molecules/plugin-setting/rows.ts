import { t } from "nsh/i18n";

/** One of several values that the person edits, which keeps its field while its text changes. */
type Row = {
	readonly identifier: number;

	/** Whether the person took it away. It stays in its place, with a button that takes that back. */
	readonly isRemoved?: boolean;
};

export type ArgumentRow = Row & {
	readonly text: string;

	/** Whether it is an empty argument that the host has. Any other empty row is one that nobody filled yet. */
	readonly isKept?: boolean;
};

/** A variable of an agent. Its value can be a secret. */
export type Variable = { name: string; value: string };

export type VariableRow = Row & Variable;

let rows = 0;

const nextIdentifier = () => {
	rows += 1;

	return rows;
};

export const argumentRow = (text = ""): ArgumentRow => ({ identifier: nextIdentifier(), text });

export const argumentRows = (values: readonly string[]): ArgumentRow[] =>
	values.map((text) => ({ ...argumentRow(text), isKept: text === "" }));

const isUnfilled = ({ text, isKept }: ArgumentRow) => text === "" && !isKept;

/** The arguments in the rows, without those that nobody filled or that the person took away. */
export const argumentsOf = (edited: readonly ArgumentRow[]): string[] =>
	edited.flatMap((row) => (row.isRemoved || isUnfilled(row) ? [] : [row.text]));

export const variableRow = (name = "", value = ""): VariableRow => ({ identifier: nextIdentifier(), name, value });

export const variableRows = (variables: Readonly<Record<string, string>>): VariableRow[] =>
	Object.entries(variables).map(([name, value]) => variableRow(name, value));

const isBlank = ({ name, value }: Variable) => name.trim() === "" && value === "";

/** The variables in the rows by name, as the host keeps them, without those that nobody filled or that went away. */
export const variablesOf = (edited: readonly VariableRow[]): Variable[] =>
	edited
		.flatMap((row) => (row.isRemoved || isBlank(row) ? [] : [{ name: row.name.trim(), value: row.value }]))
		.toSorted((one, other) => (one.name < other.name ? -1 : 1));

export const sameArguments = (one: readonly ArgumentRow[], other: readonly ArgumentRow[]): boolean =>
	JSON.stringify(argumentsOf(one)) === JSON.stringify(argumentsOf(other));

export const sameVariables = (one: readonly VariableRow[], other: readonly VariableRow[]): boolean =>
	JSON.stringify(variablesOf(one)) === JSON.stringify(variablesOf(other));

/** Takes a row away, which stays in its place unless nobody filled it. */
export const withoutRow = <Edited extends ArgumentRow | VariableRow>(
	edited: readonly Edited[],
	removed: Edited,
): Edited[] =>
	edited.flatMap((row) => {
		if (row.identifier !== removed.identifier) return [row];

		return ("text" in row ? isUnfilled(row) : isBlank(row)) ? [] : [{ ...row, isRemoved: true }];
	});

/** Takes every row away, as the default of a setting with several values does. */
export const withoutRows = <Edited extends ArgumentRow | VariableRow>(edited: readonly Edited[]): Edited[] =>
	edited.reduce<Edited[]>(withoutRow, [...edited]);

/** The rows with that one there again, or with all of them. */
export const withRow = <Edited extends Row>(edited: readonly Edited[], identifier?: number): Edited[] =>
	edited.map((row) => (identifier === undefined || row.identifier === identifier ? { ...row, isRemoved: false } : row));

/** The rows of the host, with those that the person took away still in their places. */
export function withRemovedRows<Edited extends Row>(saved: readonly Edited[], edited: readonly Edited[]): Edited[] {
	const rest = [...saved];
	const first = edited.flatMap((row) => (row.isRemoved ? [row] : rest.splice(0, 1)));

	return [...first, ...rest];
}

/** Why the host would not take a variable, or nothing. It never holds the value. */
export function variableProblem(row: VariableRow, edited: readonly VariableRow[]): string | undefined {
	if (row.isRemoved || isBlank(row)) return undefined;

	const name = row.name.trim();

	if (name === "") return t("settings.plugins.problems.nameMissing");

	if (name.includes("=") || name.includes("\0")) return t("settings.plugins.problems.nameInvalid", { name });

	const isTaken = edited.some(
		(other) => other.identifier !== row.identifier && !other.isRemoved && other.name.trim() === name,
	);

	return isTaken ? t("settings.plugins.problems.nameTaken", { name }) : undefined;
}
