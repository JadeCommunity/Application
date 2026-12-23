const MARKS = /\p{Mark}/gu;

/** A text as the search reads it, without case or accents, so that `sessao` finds `sessão`. */
export function searchable(text: string): string {
	return text.normalize("NFD").replaceAll(MARKS, "").toLowerCase();
}

/** Whether a searchable text holds every word of the query, in any order. An empty query is in every text. */
export function holdsWords(text: string, query: string): boolean {
	return searchable(query)
		.split(/\s+/)
		.every((word) => text.includes(word));
}
