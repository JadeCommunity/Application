import { tv } from "tailwind-variants/lite";

export const emptyStateClasses = tv({
	slots: {
		base: "@container/empty w-full items-center gap-4",
		// The column of the sessions is narrower than this, and there the sign would be louder than the words.
		sign: "@max-[300px]/empty:hidden",
		icon: "text-tertiary",
		// Wide enough for two lines of a sentence in a large window.
		texts: "w-full max-w-[440px] gap-1",
		title: "text-foreground pointer-coarse:text-body text-center text-[13px]/5 font-medium",
		text: "text-muted-foreground pointer-coarse:text-subheadline text-center text-[13px]/5",
		more: "w-full max-w-[440px] items-center",
		actions: "flex-row flex-wrap justify-center gap-2",
	},
	variants: {
		place: {
			page: { base: "grow justify-center px-6 py-8" },
			list: { base: "px-2 pt-10" },
			section: { base: "py-8" },
		},
		// The amber of what needs the person.
		isFault: { true: { icon: "text-attention" } },
	},
});

export const emptyPageClasses = tv({ slots: { base: "flex-1", content: "min-h-full" } });
