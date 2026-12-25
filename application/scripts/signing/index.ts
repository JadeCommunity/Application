// The certificate that signs the installed Jade, so that each install is the same application to macOS.
//
//   bun application/scripts/signing/index.ts create   makes it, once
//   bun application/scripts/signing/index.ts find     writes its SHA-1, or nothing
//
// It is in the login keychain, or in the keychain that JADE_SIGNING_KEYCHAIN names, as for a trial.
import { CERTIFICATE_NAME, createIdentity, findIdentity, loginKeychain } from "./identity";

const keychain = process.env.JADE_SIGNING_KEYCHAIN || loginKeychain();
const present = findIdentity(keychain);

switch (process.argv[2]) {
	case "find":
		if (present !== undefined) say(present);

		break;
	case "create":
		if (present === undefined) createIdentity(keychain);

		say(`The certificate "${CERTIFICATE_NAME}" is ${present === undefined ? "new" : "already"} in ${keychain}.`);
		say('The next "devenv tasks run application:install" signs Jade with it.');
		break;
	default:
		throw new Error("Say create or find.");
}

function say(line: string) {
	process.stdout.write(`${line}\n`);
}
