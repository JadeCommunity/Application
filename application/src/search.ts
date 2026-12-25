const MARKS = /\p{Mark}/gu;

/** A text as the search reads it, without case or accents, so that `sessao` finds `sessão`. */
export function searchable(text: string): string {
	return text.normalize("NFD").replaceAll(MARKS, "").toLowerCase();
}

/** Tells whether a searchable text holds every word of the query, in any order. An empty query is in every text. */
export function createSearch(query: string): (text: string) => boolean {
	const words = searchable(query).split(/\s+/);

	return (text) => words.every((word) => text.includes(word));
}

/** Whether one searchable text holds every word of the query. For many texts, `createSearch` reads the query once. */
export function holdsWords(text: string, query: string): boolean {
	return createSearch(query)(text);
}
