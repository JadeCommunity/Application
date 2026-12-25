import { spawnSync } from "node:child_process";

/** The name of the certificate, and of its key, in Keychain Access. */
export const CERTIFICATE_NAME = "Jade Local Code Signing";

/** Twenty years. A new certificate is another application to macOS, which asks for every permission again. */
const VALID_DAYS = 7300;

const CONFIGURATION = `
[req]
distinguished_name = name
x509_extensions = signing
prompt = no
[name]
CN = ${CERTIFICATE_NAME}
[signing]
basicConstraints = critical, CA:false
keyUsage = critical, digitalSignature
extendedKeyUsage = critical, codeSigning
`;

/** The keychain of the login of this person, which is unlocked while they are logged in. */
export function loginKeychain(): string {
	return run("/usr/bin/security", ["login-keychain"]).toString().trim().replaceAll('"', "");
}

/**
 * The certificate with its key in a keychain, as the SHA-1 that `codesign` takes. There is none without the key. macOS does
 * not trust it, which only matters on another Mac.
 */
export function findIdentity(keychain: string): string | undefined {
	const list = run("/usr/bin/security", ["find-identity", "-p", "codesigning", keychain]).toString();

	return new RegExp(`([0-9A-F]{40}) "${CERTIFICATE_NAME}"`).exec(list)?.[1];
}

/** Makes the certificate and its key, unless they are there, and gives what `findIdentity` does. */
export function createIdentity(keychain: string): string {
	const present = findIdentity(keychain);

	if (present !== undefined) return present;

	// The key goes from one process to the next in memory alone. It is on the disk only inside of the keychain.
	const parameters = `req -x509 -newkey rsa:3072 -nodes -sha256 -days ${VALID_DAYS} -config /dev/stdin -keyout /dev/stdout -out /dev/stdout`;
	const made = run("/usr/bin/openssl", parameters.split(" "), CONFIGURATION);

	// The keychain exports no key that came with -x, and only codesign uses it without a question to the person (-T).
	run("/usr/bin/security", ["import", "/dev/stdin", "-k", keychain, "-x", "-T", "/usr/bin/codesign"], made);

	const identity = findIdentity(keychain);

	if (identity === undefined) throw new Error(`The certificate is not in ${keychain}.`);

	return identity;
}

function run(program: string, parameters: readonly string[], input?: string | Buffer): Buffer {
	const { status, stdout, stderr, error } = spawnSync(program, parameters, { input });

	if (error) throw error;

	if (status !== 0) throw new Error(`${program} ${parameters[0]} failed: ${stderr.toString().trim()}`);

	return stdout;
}
