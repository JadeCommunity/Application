import type { Project } from "jade-client";

import { isOneOf } from "../host/known";

/** The colors that a person can choose, in the order of the settings. The host keeps these names. */
export const PROJECT_COLORS = ["red", "orange", "yellow", "green", "teal", "blue", "violet", "pink"] as const;

export type ProjectColor = (typeof PROJECT_COLORS)[number];

/** What tells a project from the others at a glance: its name, its folder, and what a person chose for its mark. */
export type ProjectLook = Pick<Project, "name"> & Partial<Pick<Project, "folder" | "icon" | "color">>;

/** The color that a person chose. One that only a newer version knows is none. */
export function chosenColor({ color }: ProjectLook): ProjectColor | undefined {
	return isOneOf(PROJECT_COLORS, color) ? color : undefined;
}

// None is the mint of the default themes, which marks what is alive (D-0092).
const HUES = [340, 205, 255, 300, 25, 60];

/**
 * The hue of a project without a chosen color. It comes from the name of the folder, which is the first name of every
 * project, so that another name does not change the color.
 */
export function hueOf({ name, folder }: ProjectLook): number {
	const seed = folder?.split("/").findLast((part) => part !== "") ?? name;
	let hash = 0;

	for (const character of seed) hash = (hash * 31 + (character.codePointAt(0) ?? 0)) % 9973;

	return HUES[hash % HUES.length];
}
