import type { Accessor, ViewRef } from "nsh";

import { effect, untracked } from "nsh";

/** The keyboard in the list of the pages, which stays on the marked one. */
export type ListKeyboard = {
	/** The elements of the pages in the list, by their page. */
	elements: Map<string, ViewRef>;

	/** Moves the keyboard to the marked page. */
	focus: () => void;

	/** An arrow took the keyboard to a page, which the list then opens. */
	reach: (page: string) => void;

	/** The keyboard came into the list, or left it. */
	enter: () => void;
	leave: () => void;
};

/** `marked` is the page that the list marks. It changes elsewhere too, such as with the keys that go back. */
export function createListKeyboard(marked: Accessor<string | undefined>): ListKeyboard {
	const elements = new Map<string, ViewRef>();
	let hasKeyboard = false;
	let reached: string | undefined;
	let isMoving = false;

	const focus = () => {
		reached = untracked(marked);
		queueMicrotask(() => elements.get(reached ?? "")?.focus());
	};

	effect(() => {
		const page = marked();
		const last = elements.get(reached ?? "");

		if (!hasKeyboard || page === reached || !last) return;

		// While a tab has the keyboard, NSH gives it to no other one of the same list. So that one lets go of it first.
		isMoving = true;
		last.blur();
	});

	return {
		elements,
		focus,
		reach: (page) => (reached = page),
		enter: () => (hasKeyboard = true),
		leave: () => {
			hasKeyboard = false;

			if (!isMoving) return;

			isMoving = false;
			focus();
		},
	};
}
