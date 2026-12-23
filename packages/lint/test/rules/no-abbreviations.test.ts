import { noAbbreviations } from "../../src/rules/no-abbreviations.ts";
import { tester } from "../utilities/tester.ts";

tester.run("no-abbreviations", noAbbreviations, {
	valid: [
		`const userIdentifier = request.identifier;
items.map((item) => item.name);
try { run(); } catch (error) { report(error); }`,
		`const application = createApplication();
const Identity = identify(user);
function appendChild(idle: boolean) {}`,
	],
	invalid: [
		{
			code: `const res = await fetch(url);`,
			errors: [{ messageId: "no-abbreviations" }],
		},
		{
			code: `items.map(el => el.name);`,
			errors: [{ messageId: "no-abbreviations" }],
		},
		{
			code: `try { run(); } catch (e) { report(e); }`,
			errors: [{ messageId: "no-abbreviations" }],
		},
		{
			code: `function parseCfg(value: string) {}`,
			errors: [{ messageId: "no-abbreviations" }],
		},
		{
			code: `class UserCtx {}`,
			errors: [{ messageId: "no-abbreviations" }],
		},
		{
			code: `function handle(req: Request) {}`,
			errors: [{ messageId: "no-abbreviations" }],
		},
		{
			code: `const id = session.identifier;`,
			errors: [{ messageId: "no-abbreviations" }],
		},
		{
			code: `const sessionId = session.identifier;`,
			errors: [{ messageId: "no-abbreviations" }],
		},
		{
			code: `const { identifier: session_id } = session;`,
			errors: [{ messageId: "no-abbreviations" }],
		},
		{
			code: `type IdMap = Map<string, Session>;`,
			errors: [{ messageId: "no-abbreviations" }],
		},
		{
			code: `const app = createApplication();`,
			errors: [{ messageId: "no-abbreviations" }],
		},
		{
			code: `function AppShell() {}`,
			errors: [{ messageId: "no-abbreviations" }],
		},
	],
});
