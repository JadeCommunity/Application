import type { SessionRequests } from "../../../sessions/requests";
import type { AttachedCard } from "../../molecules/request-card/card";

import { computed, effect, signal, untracked, View } from "nsh";

import { RequestCard } from "../../molecules/request-card";
import { contentOf, createReadiness, keyOf } from "../../molecules/request-card/readiness";
import { startedItemClasses } from "./classes";

type AskingProperties = {
	requests: SessionRequests;

	/** The most that the request can take, in points, and what it should not pass while it shows what it asks for. */
	room: number;
	wanted: number;

	/** The request scrolls with what is around it, and shows all of itself. */
	isWhole: boolean;
};

/**
 * What a session under the open one asks, with its answers. It is the card of the composer and obeys the same rules: it
 * never offers to allow what does not show (D-0156), and a press that was meant for what stood here before answers nothing.
 */
export function Asking(properties: AskingProperties) {
	const classes = () => startedItemClasses();
	const need = signal(0);

	const card = computed((): AttachedCard | undefined => {
		const request = properties.requests.pending.at(0);

		return request && { request };
	});

	const readiness = createReadiness(card);

	// Its content, because the card is a new one with each change of any session. With an agent that writes, the time would
	// begin again before it is over, and no answer would count.
	const asked = computed(() => contentOf(card()));

	// The agent can change what it asks, and the next request takes the place of the one before.
	effect(() => {
		if (asked() !== undefined) untracked(() => readiness.wait());
	});

	return (
		<Each of={[card()].filter((shown) => shown !== undefined)} key={(shown) => keyOf(shown) ?? ""}>
			{(shown) => (
				<View class={classes().request()}>
					<RequestCard
						card={shown()}
						requests={properties.requests}
						maxHeight={
							properties.isWhole ? properties.room : Math.min(properties.room, Math.max(need(), properties.wanted))
						}
						isWhole={properties.isWhole}
						onNeed={(points) => need.set(points)}
						takesAnswers={readiness.isReady(shown())}
						onEarlyPress={() => readiness.wait()}
						onAnswer={() => {}}
						onFailure={() => {}}
						onClose={() => {}}
					/>
				</View>
			)}
		</Each>
	);
}
