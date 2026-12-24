// oxlint-disable-next-line import/no-unassigned-import -- The import only registers the font that Icon names.
import "@jade/icons/lucide.woff2";

import { Button } from "@jade/components/button";
import { Icon } from "@jade/components/icon";
import { SegmentedList, SegmentedListItem } from "@jade/components/segmented-list";
import { chevronRightIcon, puzzleIcon } from "@jade/icons";
import { host, mount, signal, Text, View } from "nsh";
import { Window } from "nsh/desktop";

type Option = { title: string; detail: string };

const OPTIONS: Option[] = [
	{ title: "Ask first", detail: "The agent waits before each change." },
	{ title: "Accept", detail: "The agent changes files by itself, and still asks before it runs a command." },
	{ title: "Plan", detail: "The agent only reads." },
];

/** The options that show, which the test changes. */
const shown = signal(OPTIONS.map((option) => option.title));

host.on<string[]>("options", (titles) => shown.set(titles));

type ListsProperties = {
	name: string;

	/** The surface that the lists stand on. */
	class: string;
};

/** One list of each kind, on a surface. */
function Lists(properties: ListsProperties) {
	const picked = signal("Ask first");
	const several = signal<readonly string[]>(["Plan"]);
	const presses = signal(0);
	const options = () => OPTIONS.filter((option) => shown().includes(option.title));

	const toggle = (title: string, checked: boolean) =>
		several.update((titles) => (checked ? [...titles, title] : titles.filter((other) => other !== title)));

	return (
		<View testID={properties.name} class={properties.class}>
			<SegmentedList singleChoice label={`One of ${properties.name}`}>
				<Each of={options()}>
					{(option) => (
						<SegmentedListItem
							title={option().title}
							detail={option().detail}
							checked={picked() === option().title}
							onChange={() => picked.set(option().title)}
						/>
					)}
				</Each>
			</SegmentedList>
			<SegmentedList label={`Several of ${properties.name}`}>
				<Each of={options()}>
					{(option) => (
						<SegmentedListItem
							title={option().title}
							checked={several().includes(option().title)}
							onChange={(checked) => toggle(option().title, checked)}
						/>
					)}
				</Each>
			</SegmentedList>
			<SegmentedList>
				<SegmentedListItem title="Data" detail="What is kept." trailing={<Button label="Clear" onPress={() => {}} />} />
				<SegmentedListItem title="Content" detail="Under the texts.">
					<Text testID="free" class="text-muted-foreground text-xs">
						free content
					</Text>
				</SegmentedListItem>
				<SegmentedListItem
					title="Plugins"
					detail={`Pressed ${presses()}`}
					leading={<Icon glyph={puzzleIcon} />}
					trailing={<Icon glyph={chevronRightIcon} />}
					onPress={() => presses.update((count) => count + 1)}
				/>
			</SegmentedList>
		</View>
	);
}

mount(() => (
	<Window id="main" title="Segmented lists" defaultSize={{ width: 1000, height: 620 }}>
		<View class="bg-background flex-1 flex-row items-start gap-4 p-4">
			<Lists name="panel" class="flex-1 gap-4 p-4" />
			<Lists name="card" class="bg-muted corner-squircle flex-1 gap-4 rounded-xl p-4" />
		</View>
	</Window>
));
