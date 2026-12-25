import type { AccessibilityNode, App } from "nsh/test";

/** Presses the line of a run, and waits until the run is open or closed. */
export async function pressRun(application: App, place = 0) {
	await application.press(`id:runLine >> nth=${place}`);
	await application.wait(400);
}

function readable(node: AccessibilityNode | null): AccessibilityNode[] {
	return node === null ? [] : [node, ...node.children.flatMap(readable)];
}

/** The lines of the transcript that open, as screen readers read them. An open one ends with "*". */
export function readLines(application: App): string[] {
	return readable(application.accessibility("id:transcript")).flatMap(({ role, name, expanded }) =>
		role === "button" && expanded !== undefined ? [expanded ? `${name} *` : name] : [],
	);
}
