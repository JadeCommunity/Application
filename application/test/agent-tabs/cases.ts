import type { TabsVariant } from "../../src/components/molecules/agent-picker/tabs-variant";
import type { Preferences } from "../../src/preferences/preferences";
import type { Agent } from "jade-client";

import { fewAgents, manyAgents } from "../sessions/models";

const [claudeCode, pi, codex] = fewAgents;
const [, piWithForty] = manyAgents;

const other = (identifier: string, name: string, changes: Partial<Agent> = {}): Agent => ({
	...codex,
	identifier,
	name,
	state: "installed",
	hint: undefined,
	...changes,
});

const codexReady = other("codex", "Codex");
const long = other("opencode-enterprise", "OpenCode Enterprise com o gateway da empresa");
const six = [claudeCode, pi, codex, other("gemini", "Gemini CLI"), other("opencode", "OpenCode"), long];
const stars = ["claude-code/opus-5.5", "pi/gemini-3.5-pro"];

type Case = { name: string; agents: Agent[]; favorites?: string[]; tab?: string; query?: string };

export const cases: Case[] = [
	{ name: "Dois agentes", agents: [claudeCode, pi], favorites: stars },
	{ name: "Seis agentes", agents: six, favorites: stars },
	{ name: "Um agente", agents: [claudeCode], favorites: ["claude-code/opus-5.5"] },
	{ name: "Nome longo", agents: six, favorites: stars, tab: long.identifier },
	{ name: "Falta o login", agents: [claudeCode, pi, codex], favorites: stars, tab: "codex" },
	{ name: "Sem favoritos", agents: [claudeCode, pi], tab: "/favorites" },
	{ name: "Busca", agents: [claudeCode, pi, codexReady], favorites: stars, query: "5.5" },
	{ name: "Pi com 40", agents: [claudeCode, piWithForty], favorites: stars, tab: "pi" },
];

export const variants: { value: TabsVariant; name: string }[] = [
	{ value: "today", name: "0  Longe, à direita (hoje)" },
	{ value: "chosen", name: "1  No escolhido" },
	{ value: "every", name: "2  Em todos" },
	{ value: "list", name: "3  Na lista" },
];

export const preferencesOf = ({ favorites }: Case): Partial<Preferences> => ({ favoriteModels: favorites });
