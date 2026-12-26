import type { Accessor, Bounds, Size } from "nsh";

import { signal, windowSize } from "nsh";
import { currentWindow } from "nsh/desktop";

/** From a list to the edge of the window, in points. */
export const PICKER_MARGIN = 8;

/** Less than this shows no item with the parts of a list that never scroll. */
const SMALLEST = 160;

/** The smallest window, in points, with room for a list under the composer in its middle. */
const ROOM_UNDER_COMPOSER = 640;

type Position = { placement: "top" | "bottom" | "left" | "right"; bounds: Bounds; available: Size };

/** The side of a button where its list opens: away from the text, unless a low window has more room above. */
export function pickerSide(started: boolean): "top" | "bottom" {
	return started || windowSize().height < ROOM_UNDER_COMPOSER ? "top" : "bottom";
}

/** How high a list can be, from where it is. macOS would let it hang out of the window. */
export function createPickerRoom(): { room: Accessor<number | undefined>; place: (position: Position) => void } {
	const room = signal<number>();

	// `windowSize` is the size of the main window, and a list can be in that of the settings.
	const window = currentWindow();
	const windowHeight = () => window.state()?.bounds.size.height ?? windowSize().height;

	return {
		room,
		place: ({ placement, bounds, available }) => {
			const end = placement === "top" ? bounds.origin.y + bounds.size.height : windowHeight() - bounds.origin.y;

			room.set(Math.max(SMALLEST, Math.min(available.height, end - PICKER_MARGIN)));
		},
	};
}
