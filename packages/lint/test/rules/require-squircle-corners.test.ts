import { requireSquircleCorners } from "../../src/rules/require-squircle-corners.ts";
import { tester } from "../utilities/tester.ts";

const errors = [{ messageId: "require-squircle-corners" }];

tester.run("require-squircle-corners", requireSquircleCorners, {
	valid: [
		`const classes = tv({ slots: { base: "corner-squircle rounded-lg border" } });`,
		`<View class="corner-squircle rounded" />;`,
		`<View class={\`corner-squircle rounded-[\${radius}px]\`} />;`,
		`<View class="corner-squircle hover:rounded-xl" />;`,
		`<View class="rounded-full" />;`,
		`<View class="rounded-l-full rounded-t-none" />;`,
		`<View class="border-border bg-card" />;`,
		`const message = "The corners of a well-rounded view.";`,
	],
	invalid: [
		{ code: `const classes = tv({ slots: { base: "rounded-lg border" } });`, errors },
		{ code: `const classes = tv({ variants: { size: { small: "rounded-md" } } });`, errors },
		{ code: `const surface = "bg-card rounded-[21px]";`, errors },
		{ code: `<View class="rounded" />;`, errors },
		{ code: `<View class="rounded-t-3xl" />;`, errors },
		{ code: `<View class="hover:rounded-xl" />;`, errors },
		{ code: `<View class="rounded-(--radius)" />;`, errors },
		{ code: `<View class={\`rounded-[\${radius}px]\`} />;`, errors },
	],
});
