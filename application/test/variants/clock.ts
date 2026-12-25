/** How often the clock goes on, in milliseconds. */
const TICK = 50;

/** The time of a state, which a test moves by hand and which ends with the state. */
export type Clock = {
	/** Runs something after that many milliseconds, unless the function that it returns is called before. */
	after: (milliseconds: number, run: () => void) => () => void;

	/** Lets the time go on by itself, or stand still. */
	setPlaying: (isPlaying: boolean) => void;

	/** Goes on by that many milliseconds at once, with everything that happens meanwhile. */
	advance: (milliseconds: number) => void;

	end: () => void;
};

export function createClock(): Clock {
	let time = 0;
	let waiting: { at: number; run: () => void }[] = [];
	let timer: ReturnType<typeof setInterval> | undefined;

	const goTo = (end: number) => {
		for (;;) {
			const next = waiting.toSorted((first, second) => first.at - second.at).at(0);

			if (!next || next.at > end) break;

			time = next.at;
			waiting = waiting.filter((other) => other !== next);
			next.run();
		}

		time = end;
	};

	const setPlaying = (isPlaying: boolean) => {
		clearInterval(timer);
		timer = isPlaying ? setInterval(() => goTo(time + TICK), TICK) : undefined;
	};

	setPlaying(true);

	return {
		after: (milliseconds, run) => {
			const one = { at: time + milliseconds, run };

			waiting.push(one);

			return () => {
				waiting = waiting.filter((other) => other !== one);
			};
		},
		setPlaying,
		advance: (milliseconds) => goTo(time + milliseconds),
		end: () => {
			setPlaying(false);
			waiting = [];
		},
	};
}
