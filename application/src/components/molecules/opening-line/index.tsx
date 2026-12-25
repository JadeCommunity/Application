import type { JSX, ViewRef } from "nsh";

import { Tooltip } from "@jade/components/tooltip";
import { View } from "nsh";
import { Button } from "nsh/base";

import { OpeningArrow } from "../../atoms/opening-arrow";
import { openingLineClasses } from "./classes";

type OpeningLineProperties = {
	/** All that the line says, for screen readers. */
	label: string;

	/** What the line does not show whole. Without it there is no tooltip. */
	hint?: string;

	/** Whether there is something to open. A line without that is a text. */
	opens: boolean;
	isOpen: boolean;
	onPress: () => void;

	/** Takes the line, such as to focus it. */
	ref?: (line: ViewRef) => void;

	/** The focus came to the line. */
	onReach: (line: ViewRef) => void;

	/** The name that tests find it by. */
	testID?: string;

	children: JSX.Element;
};

/** A line of the conversation that opens in place with a press, with an arrow at its end. */
export function OpeningLine(properties: OpeningLineProperties) {
	let line: ViewRef | undefined;

	const classes = () => openingLineClasses({ opens: properties.opens });

	const hint = () => (
		<Tooltip
			label={properties.hint ?? ""}
			align="start"
			disabled={properties.hint === undefined}
			class={classes().hint()}
		/>
	);

	const drawButton = () => {
		const tooltip = hint();

		return (
			<Button
				ref={(element) => {
					line = element;
					properties.ref?.(element);
				}}
				testID={properties.testID}
				expanded={properties.isOpen}
				accessibilityLabel={properties.label}
				tooltip={tooltip}
				class={classes().base()}
				onFocusIn={() => line && properties.onReach(line)}
				onPress={() => properties.onPress()}
			>
				{properties.children}
				<OpeningArrow isOpen={properties.isOpen} />
			</Button>
		);
	};

	return (
		<If
			when={properties.opens}
			else={
				<View
					testID={properties.testID}
					accessible
					accessibilityLabel={properties.label}
					tooltip={hint()}
					class={classes().base()}
				>
					{properties.children}
					<View class={classes().noArrow()} />
				</View>
			}
		>
			{drawButton()}
		</If>
	);
}
