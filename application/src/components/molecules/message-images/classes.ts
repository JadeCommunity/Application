import { tv } from "tailwind-variants/lite";

export const messageImagesClasses = tv({
	slots: {
		// At the side of the message that they belong to, and no wider than a text of the person.
		base: "max-w-[560px] flex-row flex-wrap gap-2",
	},
	variants: {
		isOfPerson: {
			true: { base: "justify-end self-end" },
			false: { base: "mb-2 self-start" },
		},
	},
});
