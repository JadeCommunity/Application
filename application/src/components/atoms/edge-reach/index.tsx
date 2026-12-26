import { nativeComponent } from "nsh";

import { HAS_SOFT_EDGES } from "../../soft-edges";

/** The component of `jade-phone` that the system counts to a bar, and that draws nothing. */
const Reach = nativeComponent("jade.edge-reach", { props: [], events: [] });

type EdgeReachProperties = {
	/** How far over the bar the soft edge under it begins, in points. */
	height: number;
};

/** Stands in a view that has `createSoftEdges().over("bottom")`, over what that view shows. */
export function EdgeReach(properties: EdgeReachProperties) {
	return (
		<If when={HAS_SOFT_EDGES}>
			<Reach
				style={{
					position: "absolute",
					top: -properties.height,
					right: 0,
					left: 0,
					height: properties.height,
					pointerEvents: "none",
				}}
			/>
		</If>
	);
}
