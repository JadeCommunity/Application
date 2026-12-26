import type { SettingChoice } from "../../../settings/pages";

import { SegmentedList, SegmentedListItem } from "@jade/components/segmented-list";

type ChoicePageProperties = {
	choice: SettingChoice;

	/** What the choice is about, for screen readers. */
	label: string;
};

/** Every option of a choice, with a check mark at the one that is taken, and the way back to the default. */
export function ChoicePage(properties: ChoicePageProperties) {
	return (
		<>
			<SegmentedList singleChoice label={properties.label}>
				<Each of={properties.choice.options()} key={(option) => option.value}>
					{(option) => (
						<SegmentedListItem
							leading={properties.choice.mark?.(option().value)}
							title={option().title}
							checked={option().value === properties.choice.value()}
							onChange={() => properties.choice.pick(option().value)}
						/>
					)}
				</Each>
			</SegmentedList>
			<If when={properties.choice.reset?.()}>
				{(reset) => (
					<SegmentedList>
						<SegmentedListItem title={reset().label} tone="accent" onPress={() => reset().run()} />
					</SegmentedList>
				)}
			</If>
		</>
	);
}
