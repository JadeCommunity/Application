// Icon of @jade/components names the family of this font, so the import only registers it.
import "@jade/icons/lucide.woff2";

import { mount, Overlay } from "nsh";
import { Input } from "nsh/base";
import { Window } from "nsh/desktop";

import { Application } from "../../src/application";
import { sessions } from "../../src/sessions/fixtures";
import { applyTheme } from "../../src/themes/apply";
import { defaultThemes } from "../../src/themes/theme";

for (const theme of Object.values(defaultThemes)) applyTheme(theme);

let open: (link: string) => void;

// The application with a field that takes a link, because `nsh test` cannot hand one to a real window. Submit a link in
// `id:link` to open it.
mount(() => (
	<Window id="main" title="Jade" titleBar={{ style: "hidden", controlsOffset: { x: 16, y: 19 } }}>
		<Application profile="Default" sessions={sessions} listenToLinks={(listener) => (open = listener)} />
		<Overlay class="right-4 bottom-4 w-16">
			<Input testID="link" class="text-transparent caret-transparent" onSubmit={({ text }) => open(text)} />
		</Overlay>
	</Window>
));
