import { tv } from "tailwind-variants/lite";

export const systemButtonClasses = tv({
	slots: {
		// The button of iOS tells its size a frame late, and what stands around it has to know the least of it before.
		place: "min-h-11 min-w-11 shrink",
		native: "min-h-11 min-w-11 flex-1",
		// Room for a finger around what shows, which the button of iOS has by itself.
		room: "min-h-11 min-w-11 shrink p-1",
		face: "min-h-9 flex-row items-center justify-center gap-1.5 rounded-full",
		content: "shrink-0",
		title: "min-w-0 shrink truncate text-[15px]/5",
		detail: "shrink-0 text-[15px]/5",
	},
	variants: {
		tone: {
			prominent: { face: "bg-primary", content: "text-primary-foreground", title: "text-primary-foreground" },
			strong: { face: "bg-foreground", content: "text-background", title: "text-background" },
			quiet: {
				face: "bg-foreground/8",
				content: "text-foreground",
				title: "text-foreground",
				detail: "text-muted-foreground",
			},
			glass: {
				face: "bg-card border-border border",
				content: "text-foreground",
				title: "text-foreground",
				detail: "text-muted-foreground",
			},
			attention: {
				face: "bg-attention/20",
				content: "text-foreground",
				title: "text-foreground",
				detail: "text-muted-foreground",
			},
		},
		isBrief: { true: { place: "w-11" } },
		isRound: { true: { face: "w-9" }, false: { face: "px-3.5" } },
		isOff: { true: { face: "opacity-40" } },
	},
});
