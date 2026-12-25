import type { JSX } from "nsh";

import { host, View } from "nsh";

type DuringPressProperties = {
	/** What the test can have happen, by the name of its event. Each takes the value of that event. */
	events: Readonly<Record<string, (value: string) => void>>;

	children: JSX.Element;
};

/**
 * Lets something happen between the two halves of a press. The test says what with the event `duringPress`, and it happens
 * once, as the next press goes down.
 */
export function DuringPress(properties: DuringPressProperties) {
	let next: { event: string; value: string } | undefined;

	host.on<{ event: string; value: string }>("duringPress", (planned) => (next = planned));

	const happen = () => {
		if (next) properties.events[next.event]?.(next.value);

		next = undefined;
	};

	return (
		<View style={{ flex: 1 }} onTouchStart={happen}>
			{properties.children}
		</View>
	);
}
