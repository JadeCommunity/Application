import type { ViewRef } from "nsh";

import { checkIcon, chevronsUpDownIcon } from "@jade/icons";
import { platform, Text, View } from "nsh";
import { Select as BaseSelect, Radio, RadioGroup } from "nsh/base";

import { Icon } from "../icon";
import { selectClasses, selectListClasses } from "./classes";

type SelectOption = {
	value: string;
	title: string;
};

type SelectProperties = {
	options: SelectOption[];
	value: string;

	/** What the choice is about, for screen readers. */
	label: string;

	/** The element whose text screen readers read after the label. */
	describedBy?: ViewRef | null;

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
	const classes = () => selectClasses();
	const title = () => properties.options.find((option) => option.value === properties.value)?.title;

	return (
		<BaseSelect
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
					<Text class={classes().title()}>{item.title}</Text>
					<Icon glyph={checkIcon} size={14} class={classes().itemIcon()} />
				</View>
			)}
			trigger={
				<View class={classes().trigger()}>
					<Text class={classes().title()}>{title()}</Text>
					<Icon glyph={chevronsUpDownIcon} size={14} class={classes().triggerIcon()} />
				</View>
			}
		/>
	);
}

function SelectList(properties: SelectProperties) {
	const classes = () => selectListClasses();

	return (
		<RadioGroup
			axis="vertical"
			accessibilityLabel={properties.label}
			accessibilityDescribedBy={properties.describedBy}
			class={classes().base({ class: properties.class })}
		>
			<Each of={properties.options} key={(option) => option.value}>
				{(option) => (
					<Radio
						checked={option().value === properties.value}
						onChange={() => properties.onChange(option().value)}
						class={classes().option()}
					>
						<Text class={classes().title()}>{option().title}</Text>
						<Icon glyph={checkIcon} class={classes().icon()} />
					</Radio>
				)}
			</Each>
		</RadioGroup>
	);
}
