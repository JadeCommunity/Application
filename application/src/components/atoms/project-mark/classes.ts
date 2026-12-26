import { tv } from "tailwind-variants/lite";

export const projectMarkClasses = tv({
	slots: {
		tile: "corner-squircle h-4 w-4 shrink-0 items-center justify-center self-center rounded",
		letter: "text-project-foreground text-[10px] font-medium",
		icon: "shrink-0 self-center",
		none: "text-tertiary shrink-0 self-center",
	},
	variants: {
		color: {
			// The fill comes from the folder, and is dark in every theme.
			automatic: { letter: "text-white" },
			red: { tile: "bg-project-red", icon: "text-project-red" },
			orange: { tile: "bg-project-orange", icon: "text-project-orange" },
			yellow: { tile: "bg-project-yellow", icon: "text-project-yellow" },
			green: { tile: "bg-project-green", icon: "text-project-green" },
			teal: { tile: "bg-project-teal", icon: "text-project-teal" },
			blue: { tile: "bg-project-blue", icon: "text-project-blue" },
			violet: { tile: "bg-project-violet", icon: "text-project-violet" },
			pink: { tile: "bg-project-pink", icon: "text-project-pink" },
		},
	},
});
