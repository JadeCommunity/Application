import type { JSX } from "nsh";

import { keyboardFrame, nativeComponent, platform, View } from "nsh";

import { aboveKeyboardClasses } from "./classes";

/** The component of `jade-phone`, which moves the content of the view around it with the keyboard and draws nothing. */
const KeyboardAnchor = nativeComponent<{ reach: number; counted: number; spare: number }>("jade.above-keyboard", {
	props: ["reach", "counted", "spare"],
	events: [],
});

const HAS_ANCHOR = platform.os === "ios";

type Properties = {
	/** How high what stands on the keyboard is, in points. A finger that comes down to it takes the keyboard along. */
	reach: number;

	/** What of the space under the children the keyboard takes, in points. */
	spare: number;

	children: JSX.Element;
};

/**
 * A layer over a whole page, whose lower edge stays on the keyboard. On iOS it also follows a finger that drags the
 * keyboard down, frame by frame, where NSH gives the height of the keyboard only as that begins and ends to move.
 */
export function AboveKeyboard(properties: Properties) {
	return (
		<View class={aboveKeyboardClasses({ hasAnchor: HAS_ANCHOR })} style={{ pointerEvents: "box-none" }}>
			{properties.children}
			<If when={HAS_ANCHOR}>
				<KeyboardAnchor
					reach={properties.reach}
					counted={keyboardFrame().height}
					spare={properties.spare}
					style={{ position: "absolute", width: 0, height: 0 }}
				/>
			</If>
		</View>
	);
}
