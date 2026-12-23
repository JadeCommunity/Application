// What verify.ts knows about the checkout it runs in.
import { YAML } from "bun";
import { spawnSync } from "node:child_process";
import * as files from "node:fs";
import { dirname, join } from "node:path";

/** What the person who runs a command has to change. verify.ts prints its message alone. */
export class Failure extends Error {}

export function fail(message: string): never {
	throw new Failure(message);
}

function findRoot(folder: string): string {
	if (files.existsSync(join(folder, "nsh.json"))) return folder;

	if (dirname(folder) === folder) {
		console.error("Run this inside a checkout of Application.");
		process.exit(1);
	}

	return findRoot(dirname(folder));
}

/** The folder of nsh.json around the current one. */
export const root = findRoot(process.cwd());

/** What a run writes for itself. Git ignores it. */
export const scratch = join(root, ".nsh", "verify");

export function say(line: string) {
	process.stdout.write(`${line}\n`);
}

export function output(command: string, ...parameters: string[]): string {
	return spawnSync(command, parameters, { encoding: "utf8" }).stdout?.trim() ?? "";
}

type Texts = { [key: string]: string | Texts };

function flatten(texts: Texts, prefix = ""): [string, string][] {
	return Object.entries(texts).flatMap(([key, value]): [string, string][] =>
		value instanceof Object ? flatten(value, `${prefix}${key}.`) : [[prefix + key, value]],
	);
}

/** The texts of each language of `locales/`, by key: `<language>.yml`, and `<area>.<language>.yml` of a file that was split. */
export function readTexts(): Map<string, Record<string, string>> {
	const languages = new Map<string, Record<string, string>>();
	const folder = join(root, "locales");

	for (const name of files.readdirSync(folder)) {
		const language = /([^.]+)\.yml$/.exec(name)?.[1];

		if (language === undefined) continue;

		const texts = YAML.parse(files.readFileSync(join(folder, name), "utf8")) as Texts;
		languages.set(language, { ...languages.get(language), ...Object.fromEntries(flatten(texts)) });
	}

	return languages;
}
