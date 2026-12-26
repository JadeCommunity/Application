import { tv } from "tailwind-variants/lite";

export const formattedTextClasses = tv({
	slots: {
		base: "",
		// The boxes that TextView draws around parts of a text have round corners of their own.
		box: "corner-squircle",
		// The keywords and the removed lines of NSH have too little contrast on `muted`, its color for a block of code.
		codeBlock: "bg-card corner-squircle",
		// D-0092 keeps headings at 500 or less. The titles around the transcript have 13 points, so the scale is short.
		heading: "font-medium",
		heading1: "text-lg/7 pointer-coarse:text-[22px]/7",
		heading2: "text-base/6 pointer-coarse:text-[20px]/6.5",
		headingBelow: "pointer-coarse:text-body text-sm/6",
		tableCell: "pointer-coarse:text-subheadline",
		// The columns are as wide as TextView makes them in a view without room for all of them, and fill one with more.
		table: "w-min min-w-full",
	},
});

export const codeBlockClasses = tv({
	slots: {
		// The box stands around what scrolls, so that its edge is whole while the code fades.
		base: "group border-border bg-card corner-squircle overflow-hidden rounded-lg border",
		// NSH draws a box of its own around code.
		code: "rounded-none border-0 bg-transparent",
		// It covers the end of the first line, so it shows for the pointer and for the keyboard alone.
		copy: "bg-card corner-squircle absolute top-1 right-1 rounded-lg opacity-0 group-focus-within:opacity-100 group-hover:opacity-100",
	},
});
