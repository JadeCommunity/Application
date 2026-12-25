import type { JSX, ViewRef } from "nsh";

import { checkIcon, chevronsUpDownIcon } from "@jade/icons";
import { platform, Text, View } from "nsh";
import { Select as BaseSelect } from "nsh/base";

import { Icon } from "../icon";
import { SegmentedList, SegmentedListItem } from "../segmented-list";
import { selectClasses } from "./classes";

type SelectOption = {
	value: string;
	title: string;
};

type SelectProperties = {
	options: SelectOption[];
	value: string;

	/** Draws what stands before the title of an option, such as its colors. Without it, the button has less width. */
	mark?: (value: string) => JSX.Element;

	/** What the choice is about, for screen readers. */
	label: string;

	/** The element whose text screen readers read after the label. */
	describedBy?: ViewRef | null;

	/** Takes the element of the button, such as to focus it. A phone has none. */
	ref?: (element: ViewRef) => void;

	/** Where the select sits in its parent, as classes of layout. */
	class?: string;

	onChange: (value: string) => void;
};

/**
 * One choice of a list. A desktop opens the list over a button. A phone shows it in the page, because the list that NSH
 * opens there is a sheet that it draws itself, and only the system draws our sheets (D-0128).
 */
export function Select(properties: SelectProperties) {
	return platform.desktop ? SelectButton(properties) : SelectList(properties);
}

function SelectButton(properties: SelectProperties) {
	const classes = () => selectClasses({ hasMark: properties.mark !== undefined });
	const title = () => properties.options.find((option) => option.value === properties.value)?.title;

	return (
		<BaseSelect
			ref={properties.ref}
			items={properties.options}
			value={properties.value}
			onChange={({ value }) => value !== null && properties.onChange(value)}
			accessibilityLabel={properties.label}
			accessibilityDescribedBy={properties.describedBy}
			margin={8}
			class={classes().base({ class: properties.class })}
			popupClass={classes().popup()}
			popupStartingClass={classes().starting()}
			popupEndingClass={classes().ending()}
			itemClass={classes().item()}
			renderItem={(item) => (
				<View class={classes().itemContent()}>
					{properties.mark?.(item.value)}
					<Text class={classes().title()}>{item.title}</Text>
					<Icon glyph={checkIcon} size={14} class={classes().itemIcon()} />
				</View>
			)}
			trigger={
				<View class={classes().trigger()}>
					{properties.mark?.(properties.value)}
					<Text class={classes().title()}>{title()}</Text>
					<Icon glyph={chevronsUpDownIcon} size={14} class={classes().triggerIcon()} />
				</View>
			}
		/>
	);
}

function SelectList(properties: SelectProperties) {
	return (
		<SegmentedList singleChoice label={properties.label} describedBy={properties.describedBy} class={properties.class}>
			<Each of={properties.options} key={(option) => option.value}>
				{(option) => (
					<SegmentedListItem
						leading={properties.mark?.(option().value)}
						title={option().title}
						checked={option().value === properties.value}
						onChange={() => properties.onChange(option().value)}
					/>
				)}
			</Each>
		</SegmentedList>
	);
}
