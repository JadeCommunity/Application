import { expect, open, test } from "nsh/test";

// The middle of the window's buttons, which the profile, the sidebar's button and the breadcrumb share (D-0109).
const LINE = 26;

// Run it with `--target macos --headless` to look at the window in both appearances.
for (const colorScheme of ["light", "dark"] as const) {
	test(`draws the window in ${colorScheme} with the sidebar open, a tooltip and the sidebar closed`, async () => {
		const application = await open("../src/index.tsx", { width: 1200, height: 780, colorScheme });
		const middle = (selector: string) => {
			const frame = application.layout(selector);

			return frame === null ? null : frame.y + frame.height / 2;
		};

		await application.waitFor("Waiting for you");
		expect([middle("text:Default"), middle("label:Hide the sidebar"), middle("text:/")]).toEqual([LINE, LINE, LINE]);
		await application.screenshot(`.nsh/shell-${colorScheme}-open.png`);

		await application.hover("label:New session");
		await application.waitFor("text:New session");
		await application.wait(300);
		await application.screenshot(`.nsh/shell-${colorScheme}-tooltip.png`);

		await application.press("Hide the sidebar");
		expect([middle("label:Show the sidebar"), middle("text:/")]).toEqual([LINE, LINE]);
		await application.screenshot(`.nsh/shell-${colorScheme}-closed.png`);
	});
}
