import { tv } from "tailwind-variants/lite";

export const railClasses = tv({
	slots: {
		line: "bg-foreground/15 absolute w-px",
		// It turns away to the line of its row, and ends in the middle of that, whatever is open under it.
		elbow: "border-foreground/15 corner-squircle absolute top-0 w-2.5 rounded-bl-[7px] border-b border-l",
	},
});
