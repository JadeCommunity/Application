import type { Setting, SettingChoice } from "../../../settings/pages";
import type { Component } from "nsh";
import type { MenuButtonItem } from "nsh/base";

import { Icon } from "@jade/components/icon";
import { SegmentedListItem } from "@jade/components/segmented-list";
import { chevronRightIcon, chevronsUpDownIcon } from "@jade/icons";
import { View } from "nsh";

import { ChoicePage } from "../choice-page";
import { formRowClasses } from "./classes";

/** A choice that has a page of its own, which can fill all of that. */
export type OpenedChoice = { title: () => string; content: Component; isWhole?: boolean };

/** A menu with more options than this is longer than a glance. */
const OPTIONS_IN_MENU = 7;

const RESET = "reset";

type FormRowProperties = {
	setting: Setting;

	/** Tells what is wrong with the setting, or that nothing is. */
	onProblem: (problem?: string) => void;

	onChoose: (choice: OpenedChoice) => void;
};

const titleOf = (choice: SettingChoice) =>
	choice.options().find((option) => option.value === choice.value())?.title ?? choice.value();

/** The options with a check mark at the one that is taken, and under them the way back to the default. */
function menuOf(choice: SettingChoice): MenuButtonItem[] {
	const reset = choice.reset?.();

	return [
		{
			id: "options",
			label: "",
			inline: true,
			singleSelection: true,
			items: choice.options().map(({ value, title }) => ({
				id: `option/${value}`,
				label: title,
				checked: value === choice.value(),
			})),
		},
		...(reset ? [{ id: RESET, label: reset.label, icon: "arrow.uturn.backward" }] : []),
	];
}

/** A setting of a phone in one row. What it is stays as it was made. */
export function FormRow(properties: FormRowProperties) {
	const classes = () => formRowClasses();
	const { setting } = properties;
	const { control: Control, details: Details } = setting;
	const [choice, page, action] = [
		setting.choice?.(properties),
		setting.ownPage?.(properties),
		setting.action?.(properties),
	];
	const title = () => properties.setting.title();

	if (choice && (choice.mark || choice.options().length > OPTIONS_IN_MENU))
		return (
			<SegmentedListItem
				testID="setting"
				title={title()}
				value={titleOf(choice)}
				trailing={<Icon glyph={chevronRightIcon} class={classes().sign()} />}
				onPress={() => properties.onChoose({ title, content: () => <ChoicePage label={title()} choice={choice} /> })}
			/>
		);

	if (page) {
		const { mark: Mark, content } = page;

		return (
			<SegmentedListItem
				testID="setting"
				title={title()}
				value={page.value()}
				trailing={
					<View class={classes().end()}>
						{Mark && <Mark />}
						<Icon glyph={chevronRightIcon} class={classes().sign()} />
					</View>
				}
				onPress={() => properties.onChoose({ title, content, isWhole: true })}
			/>
		);
	}

	if (choice)
		return (
			<SegmentedListItem
				testID="setting"
				title={title()}
				value={titleOf(choice)}
				trailing={<Icon glyph={chevronsUpDownIcon} class={classes().sign()} />}
				menu={menuOf(choice)}
				onChange={(item) => (item === RESET ? choice.reset?.()?.run() : choice.pick(item.slice("option/".length)))}
			/>
		);

	if (action && !setting.value)
		return (
			<SegmentedListItem
				testID="setting"
				title={action.label()}
				tone={action.isDestructive ? "negative" : "accent"}
				onPress={action.run}
			/>
		);

	const hasControl = Control !== undefined && action === undefined;
	const control = () => Control && <Control label={title()} onProblem={properties.onProblem} />;

	const facts = (
		<SegmentedListItem
			testID="setting"
			title={title()}
			detail={Control || setting.value ? undefined : properties.setting.description()}
			value={properties.setting.value?.()}
			inline={hasControl && !setting.isUnder}
			trailing={hasControl && !setting.isUnder ? control() : undefined}
		>
			{Details && <Details />}
			{hasControl && setting.isUnder ? control() : undefined}
		</SegmentedListItem>
	);

	if (!action) return facts;

	return (
		<>
			{facts}
			<SegmentedListItem title={action.label()} tone="accent" onPress={action.run} />
		</>
	);
}
