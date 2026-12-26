import { signal } from "nsh";

/** Which sessions show those under them in the list. Each start of the application begins with all of them open. */
export type Folds = {
	isOpen: (session: string) => boolean;
	setOpen: (session: string, isOpen: boolean) => void;

	/** Whether the finished ones under a session show too, once the person chose. Until then each place decides. */
	showsFinished: (session: string) => boolean | undefined;
	setShowsFinished: (session: string, shows: boolean) => void;
};

/** What the person chose for some of the sessions. */
function createChoices() {
	const chosen = signal<ReadonlyMap<string, boolean>>(new Map());

	return {
		of: (session: string) => chosen().get(session),
		choose: (session: string, choice: boolean) =>
			chosen.update((current) => new Map([...current, [session, choice] as const])),
	};
}

export function createFolds(): Folds {
	const open = createChoices();
	const finished = createChoices();

	return {
		isOpen: (session) => open.of(session) ?? true,
		setOpen: open.choose,
		showsFinished: finished.of,
		setShowsFinished: finished.choose,
	};
}
