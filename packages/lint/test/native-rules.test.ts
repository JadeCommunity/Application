import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

/** A slopblock rule that a native oxlint rule enforces, with slopblock's test cases. */
type NativeRule = {
	slopblock: string;
	codes: string[];
	filename?: string;
	valid: string[];
	invalid: string[];
};

const repository = join(import.meta.dir, "../../..");

const nativeRules: NativeRule[] = [
	{
		slopblock: "no-debug-output",
		codes: ["eslint(no-console)", "eslint(no-debugger)"],
		valid: [`logger.info("ready");\nconsole.error("failed");`, `console.warn("slow");`],
		invalid: [`console.log("ready");`, `function run() {\n\tdebugger;\n}`],
	},
	{
		slopblock: "no-default-exports",
		codes: ["import(no-default-export)"],
		valid: [
			`export function Header() {}`,
			`export const client = new ApolloClient({});`,
			`export { client, cache };`,
			`export * from "./atoms";`,
		],
		invalid: [
			`export default function Header() {}`,
			`const client = new ApolloClient({});\nexport default client;`,
			`export { client as default };`,
		],
	},
	{
		slopblock: "no-default-exports",
		codes: ["import(no-default-export)"],
		filename: "tsdown.config.ts",
		valid: [`export default defineConfig({});`],
		invalid: [],
	},
	{
		slopblock: "no-inline-type-imports",
		codes: ["import(consistent-type-specifier-style)"],
		valid: [
			`import type { Something } from "module";\n\nimport { anotherThing } from "module";`,
			`import type { FC as Component } from "react";\n\nimport React, { useState } from "react";`,
			`import { type } from "arktype";`,
			`import { typeOf } from "./type-of";`,
			`import { type as kind } from "arktype";`,
			`export { type Something, anotherThing } from "module";`,
		],
		invalid: [
			`import { type Something, anotherThing } from "module";`,
			`import { type Something } from "module";`,
			`import React, { type FC as Component, useState } from "react";`,
			`import {\n\tcreateContext,\n\ttype ReactNode,\n\tuseContext,\n} from "react";`,
		],
	},
	{
		slopblock: "no-reduce-accumulator-copy",
		codes: ["oxc(no-accumulating-spread)"],
		valid: [
			`items.reduce((accumulator, item) => {\n\taccumulator.push(item);\n\treturn accumulator;\n}, []);`,
			`items.reduce((accumulator, item) => [...item.children, accumulator.length], []);`,
		],
		invalid: [
			`items.reduce((accumulator, item) => [...accumulator, item], []);`,
			`items.reduce((accumulator, item) => ({ ...accumulator, [item.id]: item }), {});`,
		],
	},
	{
		slopblock: "no-reflect-calls",
		codes: ["eslint(no-restricted-properties)"],
		valid: [`const value = owner[key];`, `Reflect.ownKeys(owner);`],
		invalid: [`const value = Reflect.get(owner, key);`, `const result = Reflect.apply(operation, owner, args);`],
	},
	{
		slopblock: "prefer-function-components",
		codes: ["react(function-component-definition)"],
		valid: [
			`export function Header(properties: HeaderProperties) {\n\treturn <header {...properties} />;\n}`,
			`const Card = memo(function Card(properties: CardProperties) {\n\treturn <div {...properties} />;\n});`,
			`const renderItem = (item: Item) => <Row item={item} />;`,
			`const Labels = ["a", "b"].map((label) => label.toUpperCase());`,
		],
		invalid: [
			`const Header = () => <header />;`,
			`export const Card = (properties: CardProperties) => {\n\treturn <div {...properties} />;\n};`,
			// The user's convention: no function expressions and no React.FC either.
			`const City = function () {\n\treturn <div />;\n};`,
			`const City: React.FC<CityProperties> = ({ name }) => <div>{name}</div>;`,
		],
	},
	{
		slopblock: "require-sorted-named-imports",
		codes: ["eslint(sort-imports)"],
		valid: [
			`import { alpha, beta, gamma } from "alpha";`,
			`import { Alpha, beta, Gamma } from "alpha";`,
			`import { TooltipPositioner as Positioner, Tooltip, TooltipTrigger as Trigger } from "ark";`,
			`import { type Alpha, beta } from "alpha";`,
			`import { alpha } from "alpha";`,
			`import beta, { alpha, gamma } from "alpha";`,
			`import {\n\talpha,\n\tbeta,\n} from "alpha";`,
		],
		invalid: [
			`import { beta, alpha } from "alpha";`,
			`import { gamma, Alpha } from "alpha";`,
			`import { Tooltip as Root, Anchor } from "ark";`,
			`import { beta, type Alpha } from "alpha";`,
			`import beta, { gamma, alpha } from "alpha";`,
			`import {\n\tgamma,\n\tbeta,\n\talpha,\n} from "alpha";`,
			// slopblock compares first letters only and lets this one through; eslint/sort-imports compares whole names.
			`import { onMount, onCleanup } from "solid";`,
		],
	},
];

type Diagnostic = { code: string; filename: string };

/** Lints every case with the repository's .oxlintrc.json in one oxlint run and groups the diagnostics by file. */
function lintCases() {
	const directory = mkdtempSync(join(tmpdir(), "slopblock-native-"));
	const files = new Map<string, string>();

	for (const [ruleIndex, rule] of nativeRules.entries())
		for (const [kind, cases] of [
			["valid", rule.valid],
			["invalid", rule.invalid],
		] as const)
			for (const [caseIndex, code] of cases.entries()) {
				const file = join(directory, `${ruleIndex}-${kind}-${caseIndex}`, rule.filename ?? "case.tsx");

				mkdirSync(dirname(file), { recursive: true });
				writeFileSync(file, `${code}\n`);
				files.set(`${ruleIndex}-${kind}-${caseIndex}`, file);
			}

	const oxlint = Bun.spawnSync(
		[join(repository, "node_modules/.bin/oxlint"), "-c", join(repository, ".oxlintrc.json"), "-f", "json", directory],
		{ cwd: repository },
	);

	const { diagnostics } = JSON.parse(oxlint.stdout.toString()) as { diagnostics: Diagnostic[] };

	rmSync(directory, { recursive: true });

	return { files, diagnostics };
}

const { files, diagnostics } = lintCases();

for (const [ruleIndex, rule] of nativeRules.entries())
	describe(`${rule.slopblock} (${rule.codes.join(", ")})`, () => {
		for (const [kind, cases] of [
			["valid", rule.valid],
			["invalid", rule.invalid],
		] as const)
			for (const [caseIndex, code] of cases.entries())
				test(`${kind}: ${code}`, () => {
					const file = files.get(`${ruleIndex}-${kind}-${caseIndex}`);
					const reported = diagnostics.filter(
						(diagnostic) => diagnostic.filename === file && rule.codes.includes(diagnostic.code),
					);

					expect(reported.length > 0).toBe(kind === "invalid");
				});
	});
