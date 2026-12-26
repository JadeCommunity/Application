// Finds the recipes of the feature map, and chooses those that a change can touch.
import { Glob, Transpiler } from "bun";
import * as files from "node:fs";
import { basename, dirname, join, relative } from "node:path";

import { fail, output, root } from "./checkout";

const FEATURES = "skills/verify-application/features";

export type Recipe = {
	/** The folder of its evidence, which names it. */
	name: string;

	feature: string;

	/** The behaviors that it proves, such as `sidebar-hide`. */
	behaviors: string[];

	/** The call of verify.ts, up to the steps. */
	call: string;

	steps: string;

	/** The file that it opens, when that is not the samples. */
	entry: string | undefined;
};

type Feature = {
	name: string;
	recipes: Recipe[];

	/** The folders that draw the feature, from its line `Code:`. */
	code: string[];
};

/** Everything that a run needs to know about a change. */
export type Choice = { recipes: Recipe[]; reasons: string[]; languages: boolean; appearances: boolean };

/** A call of verify.ts alone with its steps. A recipe with more of the shell around it needs a person or a host. */
const RECIPE =
	/^(skills\/verify-application\/scripts\/verify\.ts (?:drive|motion) "\$evidence\/([\w-]+)".*) <<'STEPS'\n([\s\S]*)\nSTEPS$/;

/** The application of a person, which needs a host that somebody started. */
const NEEDS_HOST = "application/test/host/main.tsx";

function readFeature(file: string): Feature {
	const name = basename(file, ".md");
	const text = files.readFileSync(join(root, file), "utf8");
	const code = [...(/^Code: (.*)$/m.exec(text)?.[1] ?? "").matchAll(/`([^`]+)`/g)].map(([, path]) => path);

	const missing = code.find((path) => !files.existsSync(join(root, path)));

	if (missing !== undefined) fail(`${file} names ${missing}, which does not exist. Correct its line "Code:".`);

	// A recipe is a block of the shell below an item of the list, which names its behaviors.
	const recipes = [...text.matchAll(/^- (.*)\n\n {2}```sh\n([\s\S]*?)\n {2}```/gm)].flatMap(([, item, block]) => {
		const [, call, evidence, steps] = RECIPE.exec(block.replaceAll(/^ {2}/gm, "")) ?? [];
		const entry = / --entry (\S+)/.exec(call ?? "")?.[1];

		if (call === undefined || entry === NEEDS_HOST) return [];

		const behaviors = [...item.matchAll(/`([a-z]+(?:-[a-z]+)+)`/g)].map(([, behavior]) => behavior);

		return [{ name: evidence, feature: name, behaviors, call, steps, entry }];
	});

	return { name, recipes, code };
}

function readFeatures(): Feature[] {
	return [...new Glob(`${FEATURES}/*.md`).scanSync(root)]
		.filter((file) => basename(file) !== "README.md")
		.sort()
		.map(readFeature);
}

/** Every recipe. Two that write to the same folder would mix their pictures, because they run at the same time. */
function readRecipes(features: Feature[]): Recipe[] {
	const recipes = features.flatMap((feature) => feature.recipes);
	const names = recipes.map(({ name }) => name);
	const repeated = names.find((name, index) => names.indexOf(name) !== index);

	if (repeated !== undefined) fail(`Two recipes have the evidence folder ${repeated}. Give one of them another name.`);

	return recipes;
}

/** The recipes of the features, behaviors and evidence folders with these names, or every one for `all`. */
export function findRecipes(names: string[]): Recipe[] {
	const all = readRecipes(readFeatures());
	const isNamed = (recipe: Recipe, name: string) =>
		name === "all" || [recipe.name, recipe.feature, ...recipe.behaviors].includes(name);

	const unknown = names.find((name) => !all.some((recipe) => isNamed(recipe, name)));

	if (unknown !== undefined) fail(`No recipe that runs by itself has the name ${unknown}. See ${FEATURES}/README.md.`);

	return all.filter((recipe) => names.some((name) => isNamed(recipe, name)));
}

const transpiler = new Transpiler({ loader: "tsx" });

/** The file of this checkout that an import of `from` names, if it is one. */
function resolveImport(from: string, path: string): string | undefined {
	const base = path.startsWith("@jade/components/")
		? join("packages/components/src/components", path.slice("@jade/components/".length))
		: path.startsWith(".")
			? join(dirname(from), path)
			: undefined;

	if (base === undefined) return undefined;

	return [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`].find((candidate) =>
		files.statSync(join(root, candidate), { throwIfNoEntry: false })?.isFile(),
	);
}

/** The files of `folders`, and everything that they import, one through another. */
function reach(folders: string[]): Set<string> {
	const reached = new Set<string>();
	const waiting = folders.flatMap((folder) =>
		[...new Glob("**/*.{ts,tsx}").scanSync(join(root, folder))].map((file) => join(folder, file)),
	);

	for (let file = waiting.pop(); file !== undefined; file = waiting.pop()) {
		if (reached.has(file)) continue;

		reached.add(file);

		// A picture or a font is a part of what imports it, and imports nothing.
		if (!/\.tsx?$/.test(file)) continue;

		for (const { path } of transpiler.scanImports(files.readFileSync(join(root, file), "utf8"))) {
			const imported = resolveImport(file, path);

			if (imported !== undefined) waiting.push(imported);
		}
	}

	return reached;
}

/** The files that differ from `base`, with those that Git does not know yet. */
function changedFiles(base: string): string[] {
	const start = output("git", "-C", root, "merge-base", base, "HEAD");

	if (start === "") fail(`Git knows no commit that ${base} and this checkout share.`);

	const listed = [
		output("git", "-C", root, "diff", "--name-only", start),
		output("git", "-C", root, "ls-files", "--others", "--exclude-standard"),
	];

	return listed.flatMap((names) => names.split("\n")).filter((name) => name !== "");
}

/** What the window shows is made of these. A change of anything else needs no picture. */
const SHOWN =
	/^(application\/(src|ext)\/|packages\/(components|icons)\/|nsh\.json$|bun\.lock$|Cargo\.lock$|skills\/verify-application\/scripts\/)/;

/**
 * Chooses the recipes that the changes since `base` can touch: those of each feature whose code imports a changed file.
 * A file that no feature reaches can change any of them, so every recipe runs then. A change of a text brings the other
 * language, and one of the themes the other appearance.
 */
export function chooseForChanges(base: string): Choice {
	const features = readFeatures();
	const every = readRecipes(features);
	const changed = changedFiles(base);
	const chosen = new Set<Recipe>();
	const reasons: string[] = [];
	const add = (recipes: Recipe[], reason: string) => {
		for (const recipe of recipes) chosen.add(recipe);

		reasons.push(reason);
	};

	const reached = features.map((feature) => ({ feature, code: reach(feature.code) }));

	for (const file of changed) {
		const own = features.find(({ name }) => file === `${FEATURES}/${name}.md`);

		if (own) add(own.recipes, `${file}: ${own.name}`);

		// The recipes open files of the tests, which share data with the files beside them.
		if (file.startsWith("application/test/") && !file.includes(".test.")) {
			const opened = every.filter(({ entry }) => entry !== undefined && dirname(entry) === dirname(file));

			if (opened.length > 0) add(opened, `${file}: the recipes that open ${relative(".", dirname(file))}`);
		}

		if (!SHOWN.test(file)) continue;

		const touched = reached.flatMap(({ feature, code }) => (code.has(file) ? [feature] : []));

		if (touched.length === 0) {
			add(every, `${file}: every feature, because the code of none imports it`);
			continue;
		}

		add(
			touched.flatMap(({ recipes }) => recipes),
			`${file}: ${touched.map(({ name }) => name).join(", ")}`,
		);
	}

	const languages = changed.some((file) => file.startsWith("locales/"));

	if (languages && chosen.size === 0) add(every, "locales/: every feature");

	return {
		recipes: every.filter((recipe) => chosen.has(recipe)),
		reasons,
		languages,
		appearances: changed.some((file) => file.startsWith("application/src/themes/")),
	};
}
