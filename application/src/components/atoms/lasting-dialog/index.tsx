import type { DialogProps } from "nsh/base";

import { nativeComponent, platform } from "nsh";
import { Dialog } from "nsh/base";

/** The component of `jade-phone` that leaves a picture of the dialog it stands in, and draws nothing before. */
const LastLook = nativeComponent("jade.last-look", { props: [], events: [] });

/**
 * A dialog that keeps what it shows until it is out of sight, however it closes. NSH 0.11.0 takes the content out as the
 * application closes the dialog, and on iOS an empty sheet would go down. Every sheet of a phone is one of these.
 */
export function LastingDialog(properties: DialogProps) {
	return (
		<Dialog {...properties}>
			{properties.children}
			<If when={platform.os === "ios"}>
				<LastLook style={{ position: "absolute", width: 0, height: 0 }} />
			</If>
		</Dialog>
	);
}
