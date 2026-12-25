/** Hands over what comes to the one that listens. What came before it listened waits, in order. */
export type Mailbox<Item> = {
	send: (item: Item) => void;
	listen: (listener: (item: Item) => void) => void;
};

export function createMailbox<Item>(): Mailbox<Item> {
	const waiting: Item[] = [];
	let listener: ((item: Item) => void) | undefined;

	return {
		send: (item) => {
			if (listener) return listener(item);

			waiting.push(item);
		},
		listen: (next) => {
			listener = next;

			for (const item of waiting.splice(0)) next(item);
		},
	};
}
