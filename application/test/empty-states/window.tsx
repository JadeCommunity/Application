// Icon of @jade/components names the family of this font, so the import only registers it.
import "@jade/icons/lucide.woff2";

import type { EmptyVariant } from "../../src/components/molecules/empty-state/variant";

import { host, mount, signal } from "nsh";
import { Window } from "nsh/desktop";

import { Application } from "../../src/application";
import { emptyVariant } from "../../src/components/molecules/empty-state/variant";
import { WINDOW_BUTTONS_OFFSET } from "../../src/components/molecules/panel-header/measures";
import { openPreferences } from "../../src/preferences/state";
import { readSystemAppearance } from "../../src/themes/system-appearance";
import { viewRegistry } from "../../src/views/registry";
import { files, runBrowser } from "../views/views";
import { Picker } from "./picker";
import { places } from "./places";

const preferences = await openPreferences(readSystemAppearance);
const place = signal(0);
const isHidden = signal(false);

/** The place that is drawn. There is none for a moment, because two applications cannot register their views at once. */
const drawn = signal<number | undefined>(0);

const show = (index: number) => {
	place.set(index);
	drawn.set(undefined);
	setTimeout(() => drawn.set(place()), 0);
};

viewRegistry.register(files);
runBrowser();

// Pictures are taken without the picker.
host.on<EmptyVariant>("variant", (variant) => emptyVariant.set(variant));
host.on<number>("place", show);
host.on<boolean>("hidePicker", (hides) => isHidden.set(hides));

// The application of today in the places that have nothing, with three variants of what these say (T-0238).
mount(() => (
	<Window
		id="main"
		title="Jade Vazios"
		titleBar={{ style: "hidden", controlsOffset: WINDOW_BUTTONS_OFFSET }}
		defaultSize={{ width: 1200, height: 780 }}
		minSize={{ width: 720, height: 480 }}
	>
		<Each of={[drawn()].filter((index) => index !== undefined)} key={(index) => String(index)}>
			{(index) => (
				<Application sessions={places[index()].source()} preferences={preferences} listenToLinks={() => {}} />
			)}
		</Each>
		<Picker place={place()} onPlace={show} isHidden={isHidden} />
	</Window>
));
