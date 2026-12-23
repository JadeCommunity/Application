// Icon of @jade/components names the family of this font, so the import only registers it.
import "@jade/icons/lucide.woff2";

import { mount, Overlay } from "nsh";
import { Input } from "nsh/base";
import { Window } from "nsh/desktop";

import { Application } from "../../src/application";
import { WINDOW_BUTTONS_OFFSET } from "../../src/components/molecules/panel-header/measures";
import { openPreferences } from "../../src/preferences/state";
import { sessions } from "../../src/sessions/fixtures";
import { createSamples } from "../../src/sessions/samples";

const preferences = await openPreferences("Default");

let open: (link: string) => void;

// The application with a field that takes a link, because `nsh test` cannot hand one to a real window. Submit a link in
// `id:link` to open it.
mount(() => (
	<Window id="main" title="Jade" titleBar={{ style: "hidden", controlsOffset: WINDOW_BUTTONS_OFFSET }}>
		<Application
			profile="Default"
			sessions={createSamples(sessions)}
			preferences={preferences}
			listenToLinks={(listener) => (open = listener)}
		/>
		<Overlay class="right-4 bottom-4 w-16">
			<Input testID="link" class="text-transparent caret-transparent" onSubmit={({ text }) => open(text)} />
		</Overlay>
	</Window>
));
