import { tv } from "tailwind-variants/lite";

export const iconButtonClasses = tv({
	slots: {
		base: "h-7 w-7 shrink-0 items-center justify-center",
		icon: "",
	},
	variants: {
		variant: {
			ghost: { base: "hover:bg-muted active:bg-muted/70 rounded-md" },
			primary: {
				base: "group bg-primary active:bg-primary/85 disabled:bg-muted rounded-lg",
				icon: "text-primary-foreground group-disabled:text-tertiary",
			},
		},
	},
	defaultVariants: { variant: "ghost" },
});
