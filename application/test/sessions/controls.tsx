import "@jade/icons/lucide.woff2";

import type { SessionSource } from "../../src/sessions/source";
import type { Ask, Project, RequestFailure } from "jade-client";

import { host, mount, Overlay, signal, Text } from "nsh";
import { Window } from "nsh/desktop";

import { Application } from "../../src/application";
import { WINDOW_BUTTONS_OFFSET } from "../../src/components/molecules/panel-header/measures";
import { listenToLinks } from "../../src/links/system";
import { openPreferences } from "../../src/preferences/state";
import { agents, newProjects, sessions } from "../../src/sessions/fixtures";
import { createSamples } from "../../src/sessions/samples";

const preferences = await openPreferences();

const names = ["Application", "Host", "Plugins", "Documentation"];

const projects: Project[] = names.map((name) => ({
	identifier: name,
	name,
	folder: `/Users/person/Developer/${name}`,
	folderExists: true,
	worktrees: { newWorktree: false },
}));

const gone: Project = {
	identifier: "gone",
	name: "Prototype",
	folder: "/Users/person/Developer/Prototype",
	folderExists: false,
	worktrees: { newWorktree: false },
};

const samples = createSamples(sessions, {
	projects: [...projects, gone],
	newProjects,
	// The person signed in to the last one meanwhile.
	refreshedAgents: agents.map((agent) => ({ ...agent, state: "installed", hint: undefined })),
});

const answers = signal<string[]>([]);
const answer = (value: string) => answers.update((given) => [...given, value]);

/** The samples, with the answers of the person in the window for the test to read. */
const source: SessionSource = {
	...samples,
	answerPermission: (session, request, option) => {
		answer(option);

		return samples.answerPermission(session, request, option);
	},
	answerQuestion: (session, question, given) => {
		answer(JSON.stringify(given));

		return samples.answerQuestion(session, question, given);
	},
};

/** The session that asks. No turn runs in it at first. */
const SESSION = "threat-model";

// The test plays the host and the agent, and another client.
host.on<RequestFailure | false>("failing", (failure) => samples.setFailure(failure || undefined));
host.on<boolean>("hold", samples.setHeld);
host.on<Ask>("ask", (request) => samples.ask(SESSION, request));
host.on<{ option: string; value: string }>(
	"choose",
	({ option, value }) => void samples.chooseOption(SESSION, option, value),
);

host.on<string>("answerElsewhere", (client) => samples.answerElsewhere(SESSION, client || undefined));

mount(() => (
	<Window
		id="main"
		title="Jade"
		titleBar={{ style: "hidden", controlsOffset: WINDOW_BUTTONS_OFFSET }}
		defaultSize={{ width: 1200, height: 780 }}
		minSize={{ width: 720, height: 480 }}
	>
		<Application sessions={source} preferences={preferences} listenToLinks={listenToLinks} />
		<Overlay style={{ pointerEvents: "none" }}>
			<Text>{`answers: ${answers().join("; ")}`}</Text>
		</Overlay>
	</Window>
));
