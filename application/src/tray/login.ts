import { platform, Storage } from "nsh";
import { Application } from "nsh/desktop";

/** The login in which the application last started, in the storage of NSH. */
const KEY = "tray/login";

/**
 * Whether the login of the person started the application, and not the person. Then it starts in the tray alone.
 *
 * macOS does not tell NSH what started an application. It starts the login items first of all, so with the setting on, the
 * first start of a login is that one.
 */
export async function wasStartedByLogin(): Promise<boolean> {
	if (!(await Application.launchAtLogin())) return false;

	const [login, last] = await Promise.all([readLogin(), Storage.getItem(KEY)]);

	await keepLogin(login);

	return login !== undefined && login !== last;
}

/** Turns the start at login on or off, and gives what the system made of it. */
export async function startAtLogin(enabled: boolean): Promise<boolean> {
	await Application.setLaunchAtLogin(enabled);

	// The person is in the application now, so its next start in this login is theirs too.
	if (enabled) await keepLogin(await readLogin());

	return Application.launchAtLogin();
}

async function keepLogin(login: string | undefined) {
	if (login !== undefined) await Storage.setItem(KEY, login);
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
