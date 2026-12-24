// The import of an entry that claims the real host comes after this one. Without a state directory of its own, a test would
// use the host and the sessions of the copy in development.
if (!process.env.JADE_STATE_DIRECTORY?.startsWith("/tmp/"))
	throw new Error("These tests need a state directory of their own: run `devenv tasks run application:host-test`.");
