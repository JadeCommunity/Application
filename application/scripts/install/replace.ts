import { dlopen, FFIType } from "bun:ffi";
import { execFileSync } from "node:child_process";
import * as files from "node:fs";
import { basename, dirname, join } from "node:path";

/** Of `renamex_np` in `<sys/stdio.h>`: the two paths change places in one step. */
const RENAME_SWAP = 2;

/**
 * Moves a new build of the application to the place of the installed one, where there is a whole application at every
 * moment. An application that is open keeps the files that it has open, also after they are gone from the folder.
 */
export function replaceApplication(built: string, installed: string) {
	// The dot hides the folder from the Finder and from Spotlight, and a run that was killed leaves it to the next one.
	const staging = join(dirname(installed), `.${basename(installed, ".app")}.installation`);
	const next = join(staging, basename(installed));

	files.rmSync(staging, { recursive: true, force: true });
	files.mkdirSync(staging, { recursive: true });

	// Nothing changes at the place of the installed one before the new one is whole and on the same disk.
	files.cpSync(built, next, { recursive: true, verbatimSymlinks: true, mode: files.constants.COPYFILE_FICLONE });
	execFileSync("/usr/bin/codesign", ["--verify", "--deep", "--strict", next]);

	place(next, installed);

	// Only one build may stay, because macOS opens whichever it knows of an identifier.
	files.rmSync(staging, { recursive: true });
	files.rmSync(built, { recursive: true });
}

function place(next: string, installed: string) {
	if (!files.existsSync(installed)) return files.renameSync(next, installed);

	const { symbols } = dlopen("libSystem.B.dylib", {
		renamex_np: { args: [FFIType.cstring, FFIType.cstring, FFIType.u32], returns: FFIType.i32 },
	});

	const result = symbols.renamex_np(Buffer.from(`${next}\0`), Buffer.from(`${installed}\0`), RENAME_SWAP);

	if (result !== 0) throw new Error(`macOS did not put ${next} in the place of ${installed}.`);
}
