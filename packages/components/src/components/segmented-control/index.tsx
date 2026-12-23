import type { Glyph } from "@jade/icons";
import type { ViewRef } from "nsh";

import { platform, Text } from "nsh";
import { Radio, RadioGroup } from "nsh/base";

import { Icon } from "../icon";
import { segmentedControlClasses } from "./classes";

type Segment<Value extends string> = {
	value: Value;
	label: string;
	icon: Glyph;
};

type SegmentedControlProperties<Value extends string> = {
	segments: Segment<Value>[];
	value: Value;

	/** What the choice is about, for screen readers. */
	label: string;

	/** The element whose text screen readers read after the label. */
	describedBy?: ViewRef | null;

	/** Where the control sits in its parent, as classes of layout. */
	class?: string;

	onChange: (value: Value) => void;
};

/** One choice of a few, all in sight. */
export function SegmentedControl<Value extends string>(properties: SegmentedControlProperties<Value>) {
	const classes = () => segmentedControlClasses({ touch: !platform.desktop });

	return (
		<RadioGroup
			axis="horizontal"
			accessibilityLabel={properties.label}
			accessibilityDescribedBy={properties.describedBy}
			class={classes().base({ class: properties.class })}
		>
			<Each of={properties.segments} key={(segment) => segment.value}>
				{(segment) => (
					<Radio
						checked={segment().value === properties.value}
						onChange={() => properties.onChange(segment().value)}
						class={classes().segment()}
					>
						<Icon glyph={segment().icon} size={14} class={classes().icon()} />
						<Text class={classes().label()}>{segment().label}</Text>
					</Radio>
				)}
			</Each>
		</RadioGroup>
	);
}
