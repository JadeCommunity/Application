import { platform, Storage } from "nsh";
import { Application } from "nsh/desktop";

/** The login in which the application last started, in the storage of NSH. It is there only while the setting is on. */
const KEY = "tray/login";

/**
 * Whether the login of the person started the application, and not the person. Then it starts in the tray alone.
 *
 * macOS does not tell NSH what started an application. It starts the login items first of all, so with the setting on, the
 * first start of a login is that one.
 *
 * The window waits for this. The system takes almost 40 ms to say whether the setting is on, so it is asked only when the
 * storage says that it was.
 */
export async function wasStartedByLogin(): Promise<boolean> {
	const last = await Storage.getItem(KEY);

	if (last === null) return false;

	// The person can have turned it off in the settings of the system.
	const [isOn, login] = await Promise.all([Application.launchAtLogin(), readLogin()]);

	if (!isOn) return false;

	await keepLogin(login);

	return login !== undefined && login !== last;
}

/** Turns the start at login on or off, and gives what the system made of it. */
export async function startAtLogin(enabled: boolean): Promise<boolean> {
	await Application.setLaunchAtLogin(enabled);

	// The person is in the application now, so its next start in this login is theirs too.
	await (enabled ? keepLogin(await readLogin()) : Storage.removeItem(KEY));

	return Application.launchAtLogin();
}

/** Without a login to tell from the others, the next start counts as that of a login. */
async function keepLogin(login = "") {
	await Storage.setItem(KEY, login);
}

/** What tells this login from every other: the line of `who` about the screen, which has the time of the login. */
async function readLogin(): Promise<string | undefined> {
	if (platform.os !== "macos") return undefined;

	try {
		const { code, stdout } = await process.run("/usr/bin/who", [], { timeoutMs: 500 });
		const lines = stdout.split("\n").filter((line) => / console /.test(line));

		return code === 0 && lines.length > 0 ? lines.join("\n") : undefined;
	} catch {
		return undefined;
	}
}
