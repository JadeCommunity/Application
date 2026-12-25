import type { SessionRequests } from "../../../sessions/requests";

import { cleanup, signal, View } from "nsh";

import { DOUBLE_PRESS_MILLISECONDS } from "../../double-press";
import { RequestCard } from "../../molecules/request-card";
import { familyPanelClasses } from "./classes";

/** The most that a request takes of the panel, in points. */
const MAXIMUM_HEIGHT = 400;

type InlineRequestProperties = {
	requests: SessionRequests;
};

/** What a session asks, in its place among the others, with the card that its composer has. */
export function InlineRequest(properties: InlineRequestProperties) {
	const classes = () => familyPanelClasses();
	const ready = signal<string>();
	let waiting: ReturnType<typeof setTimeout> | undefined;

	/** A press that was meant for what stood here before answers nothing (T-0191). */
	const wait = (request: string) => {
		clearTimeout(waiting);
		waiting = setTimeout(() => ready.set(request), DOUBLE_PRESS_MILLISECONDS);
	};

	cleanup(() => clearTimeout(waiting));

	return (
		<Each of={properties.requests.pending.slice(0, 1)} key={({ identifier }) => identifier}>
			{(request) => {
				const { identifier } = request();

				wait(identifier);

				return (
					<View class={classes().request()}>
						<RequestCard
							card={{ request: request() }}
							requests={properties.requests}
							maxHeight={MAXIMUM_HEIGHT}
							takesAnswers={ready() === identifier}
							onEarlyPress={() => wait(identifier)}
							onAnswer={() => {}}
							onFailure={() => {}}
							onClose={() => {}}
						/>
					</View>
				);
			}}
		</Each>
	);
}
