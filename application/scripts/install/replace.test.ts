import { afterEach, beforeEach, expect, test } from "bun:test";
import { execFileSync } from "node:child_process";
import * as files from "node:fs";
import { join } from "node:path";

import { replaceApplication } from "./replace";

let folder: string;

beforeEach(() => {
	folder = files.mkdtempSync("/tmp/ja");
});

afterEach(() => files.rmSync(folder, { recursive: true }));

/** Only macOS has applications of this kind, and the command that signs them. */
const testOnMac = test.if(process.platform === "darwin");

/** A small application whose program says `text`. */
function build(text: string): string {
	const application = join(folder, "package", "Jade.app");
	const program = join(application, "Contents", "MacOS", "Jade");

	files.mkdirSync(join(application, "Contents", "MacOS"), { recursive: true });
	files.copyFileSync("/bin/echo", program);
	files.writeFileSync(
		join(application, "Contents", "Info.plist"),
		`<plist version="1.0"><dict><key>CFBundleExecutable</key><string>Jade</string><key>CFBundleIdentifier</key><string>test</string><key>Text</key><string>${text}</string></dict></plist>`,
	);

	execFileSync("/usr/bin/codesign", ["--force", "--sign", "-", application], { stdio: "ignore" });

	return application;
}

function readInstalled(installed: string): string {
	return files.readFileSync(join(installed, "Contents", "Info.plist"), "utf8");
}

testOnMac("installs an application and then a newer one in its place, and leaves nothing else", () => {
	const installed = join(folder, "Jade.app");

	for (const text of ["first", "second"]) {
		replaceApplication(build(text), installed);

		expect(readInstalled(installed)).toContain(text);
		expect(new Set(files.readdirSync(folder))).toEqual(new Set(["Jade.app", "package"]));
		expect(files.readdirSync(join(folder, "package"))).toEqual([]);
	}
});

testOnMac("keeps the installed application when the new one is not whole", () => {
	const installed = join(folder, "Jade.app");
	replaceApplication(build("first"), installed);

	const broken = build("second");
	files.appendFileSync(join(broken, "Contents", "Info.plist"), "changed after the signature");

	expect(() => replaceApplication(broken, installed)).toThrow();
	expect(readInstalled(installed)).toContain("first");
});

testOnMac("goes on after a run that was killed", () => {
	const installed = join(folder, "Jade.app");
	files.mkdirSync(join(folder, ".Jade.installation", "Jade.app", "Contents"), { recursive: true });

	replaceApplication(build("first"), installed);

	expect(readInstalled(installed)).toContain("first");
	expect(files.existsSync(join(folder, ".Jade.installation"))).toBe(false);
});
