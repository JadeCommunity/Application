// oxlint-disable-next-line import/no-unassigned-import -- The import only registers the font that Icon names.
import "@jade/icons/lucide.woff2";

import { Breadcrumb } from "@jade/components/breadcrumb";
import { host, mount, signal, Text, View } from "nsh";
import { Window } from "nsh/desktop";

/** The places on a long way. The first one leads nowhere, as a project does. */
const TITLES = [
	"Jade",
	"Prepare the next release of the application",
	"Review the pull requests of the plugins",
	"Follow the checks of the host",
	"Measure the start",
	"Read the log of the slowest machine",
];

/** How many places the path has, and how wide it is. The test changes both. */
const depth = signal(TITLES.length);
const width = signal(900);

/** Another title for the last place. */
const last = signal<string>();

host.on<number>("depth", (places) => depth.set(places));
host.on<string>("last", (title) => last.set(title));
host.on<number>("width", (points) => width.set(points));

mount(() => {
	const parts = () =>
		TITLES.slice(0, depth()).map((title, index) => ({
			identifier: String(index),
			title: index === depth() - 1 ? (last() ?? title) : title,
			onPress: index === 0 ? undefined : () => depth.set(index + 1),
		}));

	return (
		<Window id="main" title="Breadcrumbs">
			<View class="bg-background flex-1 items-start p-4">
				<View testID="room" class="border-border flex-row border py-2" style={{ width: width() }}>
					<Breadcrumb
						start={<Text>●</Text>}
						parts={parts()}
						label="Path"
						moreLabel="Show the rest of the path"
						class="flex-1"
					/>
				</View>
			</View>
		</Window>
	);
});
