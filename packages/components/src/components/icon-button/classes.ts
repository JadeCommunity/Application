import { tv } from "tailwind-variants/lite";

export const classes = tv({
	slots: {
		button: "h-7 w-7 shrink-0 items-center justify-center",
		icon: "",
	},
	variants: {
		variant: {
			ghost: { button: "hover:bg-muted active:bg-muted/70 rounded-md" },
			primary: {
				button: "group bg-primary active:bg-primary/85 disabled:bg-muted rounded-lg",
				icon: "text-primary-foreground group-disabled:text-tertiary",
			},
		},
	},
	defaultVariants: { variant: "ghost" },
});
