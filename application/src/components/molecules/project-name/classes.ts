import { tv } from "tailwind-variants/lite";

export const projectNameClasses = tv({
	slots: {
		// As wide as the fields of a plugin.
		base: "@md:w-60",
	},
	variants: { touch: { true: { base: "flex-1" }, false: { base: "w-full" } } },
});
