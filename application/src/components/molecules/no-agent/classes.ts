import { tv } from "tailwind-variants/lite";

export const noAgentClasses = tv({
	slots: {
		agents: "w-full",
		// As high as the name, which it stands beside.
		mark: "h-5 w-4 items-center justify-center self-start pointer-coarse:h-5.5",
	},
});
