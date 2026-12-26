import type { JSX } from "nsh";

import { keyboardFrame, nativeComponent, platform, View } from "nsh";

import { aboveKeyboardClasses } from "./classes";

/** The component of `jade-phone`, which moves the content of the view around it with the keyboard and draws nothing. */
const KeyboardAnchor = nativeComponent<{ reach: number; counted: number }>("jade.above-keyboard", {
	props: ["reach", "counted"],
	events: [],
});

const HAS_ANCHOR = platform.os === "ios";

type Properties = {
	/** How high what stands on the keyboard is, in points. A finger that comes down to it takes the keyboard along. */
	reach: number;

	children: JSX.Element;
};

/**
 * A layer over a whole page, whose lower edge stays on the keyboard. On iOS it also follows a finger that drags the
 * keyboard down, frame by frame, where NSH gives the height of the keyboard only as that begins and ends to move. It goes
 * up by what the keyboard covers over the lower inset of the device, so keep the children clear of that inset.
 */
export function AboveKeyboard(properties: Properties) {
	return (
		<View class={aboveKeyboardClasses({ hasAnchor: HAS_ANCHOR })} style={{ pointerEvents: "box-none" }}>
			{properties.children}
			<If when={HAS_ANCHOR}>
				<KeyboardAnchor
					reach={properties.reach}
					counted={keyboardFrame().height}
					style={{ position: "absolute", width: 0, height: 0 }}
				/>
			</If>
		</View>
	);
}
