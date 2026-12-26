// Icon of @jade/components names the family of this font, so the import only registers it.
import "@jade/icons/lucide.woff2";

import type { LineComment, Place } from "../../src/components/git/git-tools";

import { host, mount, signal } from "nsh";
import { Window } from "nsh/desktop";

import { Application } from "../../src/application";
import { WINDOW_BUTTONS_OFFSET } from "../../src/components/molecules/panel-header/measures";
import { openPreferences } from "../../src/preferences/state";
import { createSamples } from "../../src/sessions/samples";
import { projectSectionRegistry } from "../../src/settings/pages";
import { readSystemAppearance } from "../../src/themes/system-appearance";
import { folders, places, projects, sessions } from "./sessions";
import { gitSection } from "./settings";

const preferences = await openPreferences("Default", readSystemAppearance);
const comments = signal<Readonly<Record<string, readonly LineComment[]>>>({});
const place = signal<Place>({ picked: "folder", repositories: ["Host", "Application"] });

projectSectionRegistry.register(gitSection);

/** A comment on the first line that has a text, so that a picture needs no pointer on a number. */
host.on<{ session: string; folder: string; path: string; find: string; text: string }>("comment", (asked) => {
	const file = folders[asked.session]
		?.find(({ identifier }) => identifier === asked.folder)
		?.files.find(({ path }) => path === asked.path);
	const line = file?.newText?.split("\n").findIndex((each) => each.includes(asked.find)) ?? 0;

	comments.update((all) => ({
		...all,
		[asked.session]: [
			...(all[asked.session] ?? []),
			{ identifier: `comment-${line}`, folder: asked.folder, path: asked.path, side: "new", line, text: asked.text },
		],
	}));
});

// The application with what a plugin of git would give it (T-0209). It is for looking, and nothing runs git.
mount(() => (
	<Window
		id="main"
		title="Jade"
		titleBar={{ style: "hidden", controlsOffset: WINDOW_BUTTONS_OFFSET }}
		defaultSize={{ width: 1200, height: 780 }}
		minSize={{ width: 720, height: 480 }}
	>
		<Application
			sessions={createSamples(sessions, { projects })}
			preferences={preferences}
			listenToLinks={() => {}}
			git={{
				foldersOf: (session) => folders[session] ?? [],
				commentsOf: (session) => comments()[session] ?? [],
				comment: (session, comment) =>
					comments.update((all) => ({
						...all,
						[session]: [...(all[session] ?? []), { ...comment, identifier: `comment-${comment.line}` }],
					})),
				removeComments: (session, of = () => true) =>
					comments.update((all) => ({ ...all, [session]: (all[session] ?? []).filter((comment) => !of(comment)) })),
				placesOf: (project) => (project === undefined ? undefined : places[project]),
				place,
				pickPlace: (picked) => place.set(picked),
			}}
		/>
	</Window>
));
