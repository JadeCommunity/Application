// What verify.ts and the harness that runs inside the test tell each other.

export type Variant = {
	/** The language of the person, such as `pt-BR`, whose texts `locales/` may have under a shorter name. */
	language: string;

	appearance: "light" | "dark";
	texts: Record<string, string>;
};

export type Settings = {
	/** The file that mounts the application, inside its checkout. */
	entry: string;

	/** Where the pictures go. Without a window there are none. */
	folder: string | null;

	variants: Variant[];
	width: number;
	height: number;
	lessMotion: boolean;

	/** What takes the frames of a motion: a recorder that films the window, or the steps, which write them to a folder. */
	frames?: "filmed" | { folder: string };

	/** The steps go to a session that runs already, which takes no options. */
	attached: boolean;

	timeout: number;
};

/** A rectangle of a picture, in pixels. */
export type Region = { x: number; y: number; width: number; height: number };

export type Message =
	| { kind: "shot"; name: string; moving: Region[] }
	| { kind: "record"; name: string; start: number; end: number };

/** How many frames of a motion a contact sheet has at most. */
export const SHEET_FRAMES = 20;

/** Starts the lines of the output that carry a message. */
export const MESSAGE_PREFIX = "@verify ";
