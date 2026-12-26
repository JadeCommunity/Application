import { SegmentedList, SegmentedListItem } from "@jade/components/segmented-list";
import { host, mount, signal, Text, View } from "nsh";
import { Window } from "nsh/desktop";

/** Goes up as something elsewhere changes, such as with each piece of an answer. */
const changes = signal(0);

host.on("change", () => changes.update((count) => count + 1));

let made = 0;

/** Says how many items were made before it. */
function Mark() {
	made += 1;

	return <Text>{`made ${made}`}</Text>;
}

mount(() => {
	const presses = signal(0);

	return (
		<Window id="main">
			<View class="p-4">
				<Text>{`pressed ${presses()}`}</Text>
				<SegmentedList singleChoice label="One">
					<SegmentedListItem
						title="Taken"
						leading={<Mark />}
						checked={changes() >= 0}
						onChange={() => presses.update((count) => count + 1)}
					/>
				</SegmentedList>
			</View>
		</Window>
	);
});
