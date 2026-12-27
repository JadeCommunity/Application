import { nativeComponent, platform } from "nsh";

/** The component of `jade-phone` that hears of "Increase Contrast" from the system, and that draws nothing. */
const Reader = nativeComponent<object, { change: { isIncreased: boolean } }>("jade.contrast", {
	props: [],
	events: ["change"],
});

type ContrastReaderProperties = {
	/** The person has the system draw with more contrast, or not any more. It comes first only when they do. */
	onChange: (isIncreased: boolean) => void;
};

/** Stands somewhere in the window of a phone. NSH does not say what the person chose, and only iOS is asked so far. */
export function ContrastReader(properties: ContrastReaderProperties) {
	return (
		<If when={platform.os === "ios"}>
			<Reader
				style={{ position: "absolute", width: 0, height: 0, pointerEvents: "none" }}
				onChange={({ isIncreased }) => properties.onChange(isIncreased)}
			/>
		</If>
	);
}
