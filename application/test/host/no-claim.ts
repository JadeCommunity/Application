import type { OpenOptions } from "nsh/test";

/** Why the application has no host in a test that opens it with `NO_CLAIM`. */
export const NO_CLAIM_REASON = "a test has no host";

/**
 * The `modules` with which a test opens `main.tsx` without the host of the person who runs it. A test needs that entry
 * when it is about a part of nsh.json that NSH applies to no other, such as `quitMode`.
 */
export const NO_CLAIM: OpenOptions["modules"] = {
	"jade-client": {
		"Host.claim": () => {
			throw new Error(NO_CLAIM_REASON);
		},
	},
};
