import type { Agent, AgentModel, ConfigurationOptionChoice, ImageSupport } from "jade-client";

import { agents as fixtures } from "../../src/sessions/fixtures";

const NAMES = {
	minimal: "Minimal",
	low: "Low",
	medium: "Medium",
	high: "High",
	xhigh: "Extra high",
	max: "Max",
	ultra: "Ultra",
} as const;

type Level = keyof typeof NAMES;

const levels = (...values: Level[]): ConfigurationOptionChoice[] =>
	values.map((value) => ({ value, name: NAMES[value] }));

const images: ImageSupport = { mediaTypes: ["image/png", "image/jpeg"] };

const model = (name: string, efforts: ConfigurationOptionChoice[] = [], defaultEffort?: Level): AgentModel => ({
	value: name.toLowerCase().replaceAll(" ", "-"),
	name,
	efforts: efforts.length > 0 ? efforts : undefined,
	defaultEffort,
	images,
});

const four = levels("low", "medium", "high", "max");
const five = levels("low", "medium", "high", "xhigh", "max");
const six = levels("minimal", "low", "medium", "high", "xhigh", "max");
const seven = levels("minimal", "low", "medium", "high", "xhigh", "max", "ultra");

const withModels = (identifier: string, models: AgentModel[]): Agent[] =>
	fixtures.flatMap((agent) => (agent.identifier === identifier ? [{ ...agent, models }] : []));

/** Six models over three agents, with every number of levels that a model can have, and one agent that needs a sign-in. */
export const fewAgents: Agent[] = [
	...withModels("claude-code", [
		model("Opus 5.5", four, "high"),
		model("Sonnet 5.5", five, "high"),
		model("Haiku 5.5"),
	]),
	...withModels("pi", [model("GPT-5.5", seven, "medium"), model("Gemini 3.5 Pro", levels("low", "high"), "low")]),
	...withModels("codex", [model("GPT-5.5 Codex", six, "medium")]),
];

const PROVIDERS = ["GPT-5.5", "GPT-5.5 mini", "Gemini 3.5 Pro", "Gemini 3.5 Flash", "DeepSeek V4", "Qwen 4 Coder"];
const PLACES = ["OpenAI", "Google Vertex AI", "OpenRouter", "Amazon Bedrock", "a server of this computer"];

/** Forty models over three agents. Those of Pi differ only in their end. */
export const manyAgents: Agent[] = [
	...withModels("claude-code", [
		model("Opus 5.5", four, "high"),
		model("Opus 5.5 with a context of one million", four, "high"),
		model("Sonnet 5.5", five, "high"),
		model("Haiku 5.5"),
	]),
	...withModels(
		"pi",
		PLACES.flatMap((place, index) =>
			PROVIDERS.map((name) => model(`${name} on ${place}`, index % 2 === 0 ? seven : four, "medium")),
		),
	),
	...withModels(
		"codex",
		["GPT-5.5 Codex", "GPT-5.5 Codex mini", "GPT-5.4 Codex", "GPT-5.4", "GPT-5.3 Codex", "GPT-5.2"].map((name) =>
			model(name, four, "medium"),
		),
	).map((agent): Agent => ({ ...agent, state: "installed", hint: undefined })),
];
