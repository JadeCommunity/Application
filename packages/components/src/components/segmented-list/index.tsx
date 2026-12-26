import type { Bounds, JSX, ViewRef } from "nsh";
import type { MenuButtonItem } from "nsh/base";

import { checkIcon } from "@jade/icons";
import { context, fontScale, platform, Text, View } from "nsh";
import { Button, Checkbox, MenuButton, Radio, RadioGroup } from "nsh/base";

import { Icon } from "../icon";
import { segmentedListClasses, segmentedListItemClasses } from "./classes";

type SegmentedListProperties = {
	/** What the items are about, for screen readers. A choice needs it. */
	label?: string;

	/** The element whose text screen readers read after each item of a single choice. */
	describedBy?: ViewRef | null;

	/** Makes its items one choice, where picking one leaves the others. Read once, as the list is made. */
	singleChoice?: boolean;

	/** Where the list sits in its parent, as classes of layout. */
	class?: string;

	/** Tells its place in its parent. */
	onPlace?: (bounds: Bounds) => void;

	/** The items, one right after the other: a view around several of them takes their corners. */
	children?: JSX.Element;
};

type ItemContent = {
	title: string;

	/** A sentence under the title. */
	detail?: string;

	/** Takes the element of the detail, such as to describe the control of a row by it. */
	detailRef?: (element: ViewRef) => void;

	/** A short text at the end of the line of the title, such as what a setting is set to. */
	value?: string;

	/** What screen readers say for all of a row, which holds no control then. */
	label?: string;

	/** What stands before the texts, such as an icon. */
	leading?: JSX.Element;

	/**
	 * What stands after the texts. In a row it is the control, which goes under them in a list narrower than 448 points. An
	 * item that is pressed is one element for screen readers, so it holds no other control, here or in its content.
	 */
	trailing?: JSX.Element;

	/** Keeps the control of a row at the end of its line in a narrow list too, as a phone has them. */
	inline?: boolean;

	/** Colors the title of an item that does something, or that takes something away. */
	tone?: "accent" | "negative";

	/** What the item shows under its texts, over their whole width. */
	children?: JSX.Element;

	/** The name that tests find the item by. */
	testID?: string;

	/** Takes the element of an item with `onPress`, such as to focus it. */
	ref?: (element: ViewRef) => void;

	/** Changes to the item, as classes. */
	class?: string;

	/** Tells its place in the list. */
	onPlace?: (bounds: Bounds) => void;
};

type RowProperties = { onPress?: undefined; checked?: undefined; onChange?: undefined; menu?: undefined };

type ButtonProperties = { onPress: () => void; checked?: undefined; onChange?: undefined; menu?: undefined };

type ChoiceProperties = {
	onPress?: undefined;
	checked: boolean;
	onChange: (checked: boolean) => void;
	menu?: undefined;
};

/** An item that opens the menu of a phone's system. The person chooses an item of that by its identifier. */
type MenuProperties = {
	onPress?: undefined;
	checked?: undefined;
	menu: MenuButtonItem[];
	onChange: (item: string) => void;
};

type SegmentedListItemProperties = ItemContent & (RowProperties | ButtonProperties | ChoiceProperties | MenuProperties);

/** From which text size on the name of an item and its value stand over each other. */
export const STACKING_SCALE = 1.6;

/** Whether the list around an item is one choice. */
const SingleChoice = context(false);

/**
 * A list where each item has a surface of its own, with the shape of the segmented list of Material 3 (D-0144): a small gap
 * divides the items, and only the outer corners of the first and of the last are large. The place of an item among the
 * others gives it its corners, so they follow as items come and go.
 */
export function SegmentedList(properties: SegmentedListProperties) {
	const classes = () => segmentedListClasses().base({ class: properties.class });

	if (properties.singleChoice)
		return (
			<RadioGroup
				axis="vertical"
				accessibilityLabel={properties.label}
				accessibilityDescribedBy={properties.describedBy}
				class={classes()}
				onLayout={({ bounds }) => properties.onPlace?.(bounds)}
			>
				<SingleChoice.Provider value={true}>{properties.children}</SingleChoice.Provider>
			</RadioGroup>
		);

	return (
		<View
			role={properties.label ? "group" : undefined}
			accessibilityLabel={properties.label}
			class={classes()}
			onLayout={({ bounds }) => properties.onPlace?.(bounds)}
		>
			{properties.children}
		</View>
	);
}

/**
 * An item of a `SegmentedList`. With `onPress` it is a button. With `checked` it is a choice: a radio in a list of a single
 * choice, which on a phone has a check mark at its end while it is the one, and otherwise a checkbox. Without either it is a row, which holds a control and answers no press itself. What it is
 * stays as it was made.
 */
export function SegmentedListItem(properties: SegmentedListItemProperties) {
	const place = ({ bounds }: { bounds: Bounds }) => properties.onPlace?.(bounds);

	if (platform.desktop) return drawItem(properties, place);

	// Made here and once. An expression in the frame would make it again with each value of `checked`, also with the same one,
	// and a finger that is on it would press nothing.
	const item = drawItem(properties);

	return (
		<View class={segmentedListItemClasses().frame()} onLayout={place}>
			{item}
		</View>
	);
}

type SegmentedListContentProperties = {
	/** Where what it holds sits, as classes of layout. */
	class?: string;

	children?: JSX.Element;
};

/** An item with nothing but what it holds, such as a field over its whole width. */
export function SegmentedListContent(properties: SegmentedListContentProperties) {
	const classes = () => segmentedListItemClasses({ kind: "row", touch: !platform.desktop, framed: true });

	return (
		<View class={classes().frame()}>
			<View class={classes().base({ class: properties.class })}>{properties.children}</View>
		</View>
	);
}

/** The item itself, which is alone in its frame on a phone. */
function drawItem(properties: SegmentedListItemProperties, place?: (event: { bounds: Bounds }) => void) {
	const kind = kindOf(properties, SingleChoice());

	// Each read of the children would make them again.
	const free = properties.children;

	const classes = () =>
		segmentedListItemClasses({
			kind,
			pressable: kind !== "row",
			tall: Boolean(free),
			touch: !platform.desktop,
			framed: !platform.desktop,
			inline: properties.inline,
			tone: properties.tone,
			// The name and the value have no room beside each other in the largest texts, and iOS puts them over each other too.
			stacked: !platform.desktop && fontScale() > STACKING_SCALE,
		});

	const base = () => classes().base({ class: properties.class });

	/**
	 * What it is called while it can be pressed. NSH would make that from what is in it, also from the character of a hidden
	 * icon. Only who gives it children knows what those say.
	 */
	const name = () => {
		if (properties.label !== undefined || free) return properties.label;

		return [properties.title, properties.value, properties.detail].filter(Boolean).join(", ");
	};

	const texts = (place?: string) => (
		<View class={classes().texts({ class: place })}>
			<Text class={classes().title()}>{properties.title}</Text>
			<If when={properties.detail}>
				{(detail) => (
					<Text ref={properties.detailRef} class={classes().detail()}>
						{detail()}
					</Text>
				)}
			</If>
		</View>
	);

	const content = () => (
		<>
			{properties.leading}
			<View class={classes().body()}>
				<View class={classes().content()}>
					<If when={properties.value} else={texts()}>
						{(value) => (
							<View class={classes().line()}>
								{texts("min-w-0 shrink")}
								<Text class={classes().value()}>{value()}</Text>
							</View>
						)}
					</If>
					{free}
				</View>
				{properties.trailing}
			</View>
		</>
	);

	switch (kind) {
		case "row":
			return (
				<View
					testID={properties.testID}
					accessible={properties.label === undefined ? undefined : true}
					accessibilityLabel={properties.label}
					class={base()}
					onLayout={place}
				>
					{content()}
				</View>
			);
		case "button":
			return (
				<Button
					ref={properties.ref}
					testID={properties.testID}
					accessibilityLabel={name()}
					class={base()}
					onLayout={place}
					onPress={() => properties.onPress?.()}
				>
					{content()}
				</Button>
			);
		case "menu":
			return (
				<MenuButton
					testID={properties.testID}
					items={properties.menu}
					// The button of the system covers the texts.
					accessibilityLabel={name()}
					class={base()}
					onLayout={place}
					onSelect={({ id }) => (properties as MenuProperties).onChange(id)}
				>
					{content()}
				</MenuButton>
			);
		case "choice":
			return (
				<Button
					testID={properties.testID}
					role="radio"
					accessibilityLabel={name()}
					accessibilityState={{ checked: properties.checked }}
					class={base()}
					onLayout={place}
					// The one that is checked answers too, because a person can press it to leave with it.
					onPress={() => (properties as ChoiceProperties).onChange(true)}
				>
					{content()}
					<View class={classes().check()}>
						<If when={properties.checked}>
							<Icon glyph={checkIcon} size={20} class={classes().checkMark()} />
						</If>
					</View>
				</Button>
			);
		case "radio":
			return (
				<Radio
					testID={properties.testID}
					checked={properties.checked}
					class={base()}
					onLayout={place}
					onChange={({ checked }) => (properties as ChoiceProperties).onChange(checked)}
				>
					<View class={classes().indicator()}>
						<View class={classes().mark()} />
					</View>
					{content()}
				</Radio>
			);
		case "checkbox":
			return (
				<Checkbox
					testID={properties.testID}
					checked={properties.checked}
					class={base()}
					onLayout={place}
					indicatorClass={classes().indicator()}
					indicator={<Icon glyph={checkIcon} size={12} class={classes().mark()} />}
					onChange={({ checked }) => (properties as ChoiceProperties).onChange(checked)}
				>
					{content()}
				</Checkbox>
			);
	}
}

function kindOf(properties: SegmentedListItemProperties, isSingleChoice: boolean) {
	if (properties.menu) return "menu";

	if (properties.onPress) return "button";

	if (properties.checked === undefined) return "row";

	if (!isSingleChoice) return "checkbox";

	return platform.desktop ? "radio" : "choice";
}
