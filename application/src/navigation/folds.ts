import { signal } from "nsh";

/** Which sessions show those under them in the list. Each start of the application begins with all of them open. */
export type Folds = {
	isOpen: (session: string) => boolean;
	setOpen: (session: string, isOpen: boolean) => void;

	/** Whether the finished ones under a session show too. They are folded until the person opens them. */
	showsFinished: (session: string) => boolean;
	setShowsFinished: (session: string, shows: boolean) => void;
};

/** A set of sessions that the person changes. */
function createChoice() {
	const chosen = signal<ReadonlySet<string>>(new Set());

	return {
		has: (session: string) => chosen().has(session),
		set: (session: string, isChosen: boolean) =>
			chosen.update((current) => {
				const others = [...current].filter((other) => other !== session);

				return new Set(isChosen ? [...others, session] : others);
			}),
	};
}

export function createFolds(): Folds {
	const folded = createChoice();
	const finished = createChoice();

	return {
		isOpen: (session) => !folded.has(session),
		setOpen: (session, isOpen) => folded.set(session, !isOpen),
		showsFinished: finished.has,
		setShowsFinished: finished.set,
	};
}
