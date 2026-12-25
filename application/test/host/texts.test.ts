import type { HostState } from "jade-client";

import { setLocale } from "nsh/i18n";
import { expect, test } from "nsh/test";

import { explainHost } from "../../src/host/texts";

const OLDER_HOST: HostState = {
	kind: "versionNotSupported",
	application: { minimum: 3, maximum: 3 },
	host: { minimum: 2, maximum: 2 },
};

const NEWER_HOST: HostState = { ...OLDER_HOST, host: { minimum: 4, maximum: 4 } };

for (const [locale, asksToOpenAgain] of [
	["en", "Quit Jade and open it again."],
	["pt", "Encerre o Jade e abra de novo."],
] as const) {
	test(`names the command that brings the host of an update, in ${locale}`, () => {
		setLocale(locale);

		expect(explainHost(OLDER_HOST, false).reason).toContain("devenv tasks run application:install");

		// A copy in development has no host in it, so the command would not help.
		expect(explainHost(OLDER_HOST, true).reason).not.toContain("application:install");
	});

	// After an update, the application of before still runs.
	test(`asks to open the application again when the host is newer, in ${locale}`, () => {
		setLocale(locale);

		expect(explainHost(NEWER_HOST, false).reason).toContain(asksToOpenAgain);
	});
}
