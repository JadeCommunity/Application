import { afterEach, beforeEach, expect, setDefaultTimeout, test } from "bun:test";
import { execFileSync, spawnSync } from "node:child_process";
import * as files from "node:fs";
import { join } from "node:path";

import { createIdentity, findIdentity } from "./identity";

// The keychain and `codesign` answer in a second, and take more than the 5 s of bun on a very busy Mac.
setDefaultTimeout(60_000);

/** Only macOS has keychains. */
const testOnMac = test.if(process.platform === "darwin");

let folder: string;
let keychain: string;

/**
 * The home folder of the test. macOS keeps the list of the keychains that it searches there, so the one of the person stays
 * as it is.
 */
const home = () => ({ ...process.env, HOME: folder });

beforeEach(() => {
	folder = files.mkdtempSync("/tmp/ja");
	keychain = join(folder, "test.keychain-db");
	files.mkdirSync(join(folder, "Library", "Preferences"), { recursive: true });

	if (process.platform !== "darwin") return;

	security("create-keychain", "-p", "test", keychain);

	// On macOS 15, codesign finds a key only in the keychains that macOS searches, whatever --keychain names.
	security("list-keychains", "-d", "user", "-s", keychain);
});

afterEach(() => {
	if (process.platform === "darwin") security("delete-keychain", keychain);

	files.rmSync(folder, { recursive: true });
});

function security(...parameters: string[]): string {
	return execFileSync("/usr/bin/security", parameters, { encoding: "utf8", env: home() });
}

/** Signs a copy of a program, and gives what macOS knows the application by. */
function sign(program: string, identity: string): string {
	const copy = join(folder, "Jade");
	files.copyFileSync(program, copy);

	execFileSync(
		"/usr/bin/codesign",
		["--force", "--timestamp=none", "--sign", identity, "--keychain", keychain, "--identifier", "test", copy],
		{ env: home() },
	);

	execFileSync("/usr/bin/codesign", ["--verify", "--strict", copy]);

	return spawnSync("/usr/bin/codesign", ["-d", "-r-", copy], { encoding: "utf8" }).stdout.trim();
}

testOnMac("makes one certificate, however often it is asked", () => {
	expect(findIdentity(keychain)).toBeUndefined();

	const identity = createIdentity(keychain);

	expect(createIdentity(keychain)).toBe(identity);
	expect(findIdentity(keychain)).toBe(identity);
	expect(security("find-certificate", "-a", keychain).match(/^keychain:/gm)).toHaveLength(1);
});

testOnMac("gives two builds the same requirement, which one without the certificate does not have", () => {
	const identity = createIdentity(keychain);
	const requirement = sign("/bin/echo", identity);

	expect(requirement).toContain(`certificate leaf = H"${identity.toLowerCase()}"`);
	expect(sign("/bin/cat", identity)).toBe(requirement);
	expect(sign("/bin/cat", "-")).not.toBe(requirement);
});
