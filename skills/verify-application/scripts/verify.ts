#!/usr/bin/env bun
import type { Message, Region, Settings, Variant } from "./protocol";
import type { Recipe } from "./recipes";
// Drives the application for whoever verifies it. SKILL.md says when to use each command.
import type { ChildProcess } from "node:child_process";

import { spawn, spawnSync } from "node:child_process";
import * as files from "node:fs";
import { basename, join, resolve } from "node:path";
import { text } from "node:stream/consumers";
import { parseArgs } from "node:util";

import { fail, Failure, output, readTexts, root, say } from "./checkout";
import { build, film, pictures, stopFilming } from "./pictures";
import { SHEET_FRAMES } from "./protocol";
import { chooseForChanges, findRecipes } from "./recipes";
import { run, withScratch } from "./run";
import { currentSession, listSessions, start, stop } from "./session";

const USAGE = `verify.ts doctor
verify.ts recipes <folder> --changed [--base origin/main]
verify.ts recipes <folder> <feature or behavior>...   or all
verify.ts drive <folder> [--quick | --visible | --attach]
verify.ts motion <folder> [--live] [--region x,y,width,height]
verify.ts compare <folder before> <folder after>
verify.ts start [--language pt-BR]
verify.ts stop   ends that session and removes what a run that was killed left behind

recipes runs those of the feature map, several at once, in English and light.
drive and motion take steps from standard input, and --dark, --language pt-BR, --size 1200x780, --less-motion,
--entry <file> and --timeout <seconds>. drive writes pictures to the folder, and motion contact sheets.
All three take --languages, --appearances, and --everywhere for both.`;

const { values: options, positionals } = parseArgs({
	allowPositionals: true,
	options: {
		quick: { type: "boolean", default: false },
		visible: { type: "boolean", default: false },
		attach: { type: "boolean", default: false },
		everywhere: { type: "boolean", default: false },
		languages: { type: "boolean", default: false },
		appearances: { type: "boolean", default: false },
		changed: { type: "boolean", default: false },
		base: { type: "string", default: "origin/main" },
		dark: { type: "boolean", default: false },
		language: { type: "string", default: "en" },
		size: { type: "string", default: "1200x780" },
		"less-motion": { type: "boolean", default: false },
		timeout: { type: "string" },
		entry: { type: "string", default: "application/src/samples.tsx" },
		live: { type: "boolean", default: false },
		region: { type: "string", default: "window" },
	},
});

/** The file of a folder of pictures that names what always moves in each. */
const MOVING_FILE = "moving.json";

/** How long the steps of one language and appearance may take, in seconds. A motion takes 20 pictures for each record. */
const STEPS_SECONDS = 60;
const MOTION_SECONDS = 180;

const SHEET_COLUMNS = 4;
const SHEET_FRAME_WIDTH = 400;

function variants(language: string): Variant[] {
	const texts = readTexts();

	// As NSH does: the texts of a region that has none are those of its language.
	const chosen = texts.get(language) ?? texts.get(language.split("-")[0]);

	if (chosen === undefined) fail(`locales/ has ${[...texts.keys()].join(" and ")}, not ${language}.`);

	const languages =
		options.everywhere || options.languages
			? [...texts.values()].map((each) => ({ language: each.language, texts: each }))
			: [{ language, texts: chosen }];
	const appearances: Variant["appearance"][] =
		options.everywhere || options.appearances ? ["light", "dark"] : [options.dark ? "dark" : "light"];

	return languages.flatMap((each) => appearances.map((appearance) => ({ ...each, appearance })));
}

function settings(folder: string | null, language: string, seconds = STEPS_SECONDS): Settings {
	const [width, height] = options.size.split("x").map(Number);

	return {
		entry: options.entry,
		folder,
		variants: variants(language),
		width,
		height,
		lessMotion: options["less-motion"],
		attached: options.attach,
		timeout: Number(options.timeout ?? seconds) * 1000,
	};
}

function readMoving(folder: string): Record<string, Region[]> {
	const file = join(folder, MOVING_FILE);

	return files.existsSync(file) ? (JSON.parse(files.readFileSync(file, "utf8")) as Record<string, Region[]>) : {};
}

/** While the screen is locked, the window server gives no picture, so nothing can be filmed. */
function isScreenLocked(): boolean {
	return /"CGSSessionScreenIsLocked"\s*=\s*Yes/.test(output("ioreg", "-n", "Root", "-d1"));
}

/** The last line of a run whose pictures are not those of the screen, so that nobody judges a look by them. */
function sayDrawnInProcess() {
	say(
		"These pictures are not what the screen shows: the window server gave none, as while the screen is locked. NSH drew them without the window's buttons and most of the edge of the composer. Take them again once the person has unlocked it.",
	);
}

async function drive(folder: string) {
	const session = options.attach ? currentSession() : null;

	if (options.attach && session === null) fail("No session of this checkout runs. verify.ts start opens one.");

	if (session && options.everywhere)
		fail("A session keeps the language it started with. Use --everywhere without --attach.");

	const steps = await text(process.stdin);
	const platform = session?.port ?? (options.quick ? "engine" : options.visible ? "window" : "host");
	files.mkdirSync(folder, { recursive: true });

	const { succeeded, messages, drawnInProcess } = await withScratch((scratch) =>
		run(steps, settings(options.quick ? null : folder, session?.language ?? options.language), {
			folder: scratch,
			platform,
		}),
	);

	const moving = readMoving(folder);

	for (const message of messages)
		if (message.kind === "shot") {
			moving[message.name] = message.moving;
			say(join(folder, `${message.name}.png`));
		}

	if (messages.length > 0) files.writeFileSync(join(folder, MOVING_FILE), JSON.stringify(moving, null, "\t"));

	if (drawnInProcess) sayDrawnInProcess();

	if (!succeeded) process.exitCode = 1;
}

/** A recipe spends its time waiting for motions and pictures, and not on the processor, so six take as long as one. */
const RECIPES_AT_ONCE = 6;

/** Runs a recipe as its feature file has it, in the languages and the appearances of this run. */
async function runRecipe(recipe: Recipe, folder: string, variantOptions: string): Promise<boolean> {
	// What says `--everywhere` holds in each language and appearance. The others hold in the one that they name.
	const call = recipe.call.replace(" --everywhere", variantOptions);
	const begin = Date.now();
	const shell = spawn("bash", ["-c", `${call} <<'STEPS'\n${recipe.steps}\nSTEPS`], {
		cwd: root,
		env: { ...process.env, evidence: folder },
		stdio: ["ignore", "pipe", "pipe"],
	});

	const [log, errors, status] = await Promise.all([
		text(shell.stdout),
		text(shell.stderr),
		new Promise<number | null>((settle) => shell.on("close", settle)),
	]);

	const place = join(folder, `${recipe.name}.log`);
	files.writeFileSync(place, log + errors);

	const seconds = ((Date.now() - begin) / 1000).toFixed(1);

	if (status === 0) {
		say(`ok      ${recipe.name}, ${seconds} s`);

		return true;
	}

	const reasons = (log + errors).split("\n").filter((line) => !/^(✓|warn|Building|These pictures)|\.png$/.test(line));
	say(`FAILED  ${recipe.name} of ${recipe.feature}, ${seconds} s, ${place}\n${reasons.join("\n").trimEnd()}`);

	return false;
}

async function runRecipes(folder: string, names: string[]) {
	if (options.changed === names.length > 0) fail("Name what to run, or give --changed.");

	const chosen = options.changed ? chooseForChanges(options.base) : undefined;
	const wanted = chosen?.recipes ?? findRecipes(names);

	for (const reason of chosen?.reasons ?? []) say(reason);

	const isLocked = isScreenLocked();
	const recipes = wanted.filter(({ call }) => !(isLocked && call.includes(" --live")));

	for (const recipe of wanted)
		if (!recipes.includes(recipe)) say(`not run ${recipe.name}: it films the window, and the screen is locked`);

	if (recipes.length === 0) return say("No recipe to run.");

	const languages = options.everywhere || options.languages || chosen?.languages;
	const appearances = options.everywhere || options.appearances || chosen?.appearances;
	const variantOptions = `${languages ? " --languages" : ""}${appearances ? " --appearances" : ""}`;

	files.mkdirSync(folder, { recursive: true });

	const begin = Date.now();

	// A motion takes longest, so it starts early and does not run alone at the end.
	const isMotion = ({ call }: Recipe) => call.includes("verify.ts motion");
	const [first, ...others] = [...recipes.filter((recipe) => !isMotion(recipe)), ...recipes.filter(isMotion)];
	others.sort((one, other) => Number(isMotion(other)) - Number(isMotion(one)));

	// The first one builds the host of the application when it has to, which the others would all wait for.
	const results = [await runRecipe(first, folder, variantOptions)];
	const run = async () => {
		for (let recipe = others.shift(); recipe !== undefined; recipe = others.shift())
			results.push(await runRecipe(recipe, folder, variantOptions));
	};

	await Promise.all(Array.from({ length: RECIPES_AT_ONCE }, run));

	const failed = results.filter((succeeded) => !succeeded).length;
	const seconds = Math.round((Date.now() - begin) / 1000);
	say(`${results.length} recipes in ${seconds} s, ${failed} failed. Their pictures are in ${folder}.`);

	if (failed > 0) process.exitCode = 1;
}

/** The filmed frames that were on the screen at moments an equal time apart, each once. */
function chooseFrames(moments: number[], start: number, end: number): number[] {
	const chosen = Array.from({ length: SHEET_FRAMES }, (_, index) => {
		const moment = start + ((end - start) * index) / (SHEET_FRAMES - 1);

		return moments.findLast((frame) => frame <= moment);
	});

	return [...new Set(chosen)].filter((frame) => frame !== undefined);
}

function readMoments(names: string[]): number[] {
	return names.map((name) => Number.parseInt(name, 10)).sort((one, other) => one - other);
}

/** The frames of one motion, in their order. */
function findFrames(folder: string, { name, start, end }: Extract<Message, { kind: "record" }>): string[] {
	const names = files.readdirSync(folder);

	if (!options.live) {
		const own = names.flatMap((file) => (file.startsWith(`${name}.`) ? [file.slice(name.length + 1)] : []));

		return readMoments(own).map((moment) => join(folder, `${name}.${moment}.png`));
	}

	const moments = readMoments(names);

	if (moments.length === 0 || moments[0] > start) fail(`${name}: the recorder began after the motion. Run it again.`);

	return chooseFrames(moments, start, end).map((moment) => join(folder, `${moment}.png`));
}

async function motion(folder: string) {
	const steps = await text(process.stdin);
	files.mkdirSync(folder, { recursive: true });

	// The recorder has to start while the window opens, so it cannot wait for its compiler then.
	build();

	await withScratch(async (scratch) => {
		const frames = join(scratch, "frames");
		files.mkdirSync(frames);

		let recorder: ChildProcess | undefined;
		const { succeeded, messages, drawnInProcess } = await run(
			steps,
			{ ...settings(folder, options.language, MOTION_SECONDS), frames: options.live ? "filmed" : { folder: frames } },
			{
				folder: scratch,
				platform: "host",
				onHost: options.live ? (host) => (recorder = film(host, frames)) : undefined,
			},
		);

		if (recorder) await stopFilming(recorder);

		if (!succeeded) process.exitCode = 1;

		for (const message of messages) {
			if (message.kind !== "record") continue;

			const { name, start, end } = message;
			const chosen = findFrames(frames, message);
			const file = join(folder, `${name}.png`);
			const size = options.size.split("x")[0];
			pictures("sheet", file, `${SHEET_COLUMNS}`, `${SHEET_FRAME_WIDTH}`, size, options.region, `${start}`, ...chosen);

			say(`${file}: ${chosen.length} frames of ${end - start} ms`);
		}

		if (drawnInProcess) sayDrawnInProcess();
	});
}

function compare(before: string, after: string) {
	const names = (folder: string) => files.readdirSync(folder).filter((name) => name.endsWith(".png"));
	const [old, current] = [names(before), names(after)];
	const [oldMoving, currentMoving] = [readMoving(before), readMoving(after)];
	const differences = join(after, "differences");
	files.rmSync(differences, { recursive: true, force: true });
	files.mkdirSync(differences);

	for (const name of new Set([...old, ...current])) {
		if (!old.includes(name) || !current.includes(name)) {
			say(`${name}: only in ${old.includes(name) ? before : after}`);
			process.exitCode = 1;
			continue;
		}

		const state = basename(name, ".png");
		const ignored = [...(oldMoving[state] ?? []), ...(currentMoving[state] ?? [])];
		const result = pictures(
			"compare",
			join(before, name),
			join(after, name),
			join(differences, name),
			...ignored.map(({ x, y, width, height }) => [x, y, width, height].join(",")),
		);

		say(`${name}: ${result}`);

		if (result !== "same") process.exitCode = 1;
	}
}

function doctor() {
	const problems: string[] = [];
	const check = (name: string, works: boolean, remedy: string) => {
		say(`${works ? "ok    " : "FAILED"} ${name}${works ? "" : `: ${remedy}`}`);

		if (!works) problems.push(name);
	};

	say(`checkout ${root}, ${output("git", "-C", root, "log", "-1", "--format=%h %s")}`);
	check(
		output("nsh", "--version") || "nsh",
		output("nsh", "--version") !== "",
		"it is not on PATH, see Launch in SKILL.md",
	);

	const built = ["packages/icons/dist/index.js", "application/theme.json"].map((path) => join(root, path));
	const sources = ["packages/icons/src", "packages/icons/scripts", "application/src/themes/theme.ts", "bun.lock"];
	const old = output("find", ...sources.map((path) => join(root, path)), "-newer", built[0]);
	check(
		"the build is newer than its sources",
		built.every((path) => files.existsSync(path)) && old === "",
		"run bun run build",
	);

	const compiles = spawnSync("/usr/bin/xcrun", ["--find", "swiftc"]).status === 0;
	check("pictures can be compared", compiles, "install the command line tools of Xcode");
	check(
		"windows can be filmed",
		compiles && pictures("permission") === "granted",
		"the terminal needs Screen Recording in System Settings, which only the person can give",
	);

	check(
		"the screen is unlocked",
		!isScreenLocked(),
		"pictures lack the window's buttons and most of the edge of the composer, and only the person can unlock it",
	);

	const sessions = listSessions();
	say(`${sessions.length} sessions of nsh on this machine`);

	for (const session of sessions) say(`  ${session}`);

	if (problems.length > 0) process.exitCode = 1;
}

async function main() {
	const [command, ...folders] = positionals;
	const [first, second] = folders.map((folder) => resolve(folder));

	if (command === "doctor") return doctor();

	if (command === "start") return start(options.language);

	if (command === "stop") return stop();

	if (command === "recipes" && first) return runRecipes(first, folders.slice(1));

	if (command === "drive" && first) return drive(first);

	if (command === "motion" && first) return motion(first);

	if (command === "compare" && first && second) return compare(first, second);

	return fail(USAGE);
}

try {
	await main();
} catch (error) {
	console.error(error instanceof Failure ? error.message : error);
	process.exitCode = 1;
}
