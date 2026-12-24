import { focusRing } from "@jade/components/focus-ring";
import { tv } from "tailwind-variants/lite";

export const appearanceModePickerClasses = tv({
	slots: {
		base: "flex-row gap-3",
		card: [
			focusRing,
			// The corners share their center with those of the picture: its 6 points, the padding and the border. The edge of the
			// picked card takes its second point from the padding, so that nothing moves.
			"group border-border bg-card checked:border-primary corner-squircle flex-1 gap-1.5 rounded-xl border p-[5px] pb-1.5 checked:border-2 checked:p-1 checked:pb-[5px]",
			// The pointer changes the fill alone, because the edge and the name say which card is picked.
			"hover:bg-tertiary/10 active:bg-tertiary/25",
		],
		rightHalf: "absolute inset-0",
		name: "text-muted-foreground group-checked:text-foreground text-center text-[13px]",
	},
});
