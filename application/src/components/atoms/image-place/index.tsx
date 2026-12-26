import { nativeComponent, platform } from "nsh";

/** The component of `jade-phone` that tells the system where an image is, and draws nothing. */
const Place = nativeComponent("jade.picture", { props: ["name", "fills", "isLarge"], events: [] });

type ImagePlaceProperties = {
	/** What the small image and the large one have in common. */
	name: string;

	/** Whether a small image is cut to fill its place. */
	fills?: boolean;

	/** Whether it is the large image, of the page that shows. */
	isLarge?: boolean;
};

/**
 * Covers the view of an image, small or large, so that iOS moves the one into the other and back. NSH says only which view a
 * page comes from, and the image of the page would not lie on it.
 */
export function ImagePlace(properties: ImagePlaceProperties) {
	return (
		<If when={platform.os === "ios"}>
			<Place
				name={properties.name}
				fills={properties.fills ?? false}
				isLarge={properties.isLarge ?? false}
				style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, pointerEvents: "none" }}
			/>
		</If>
	);
}
