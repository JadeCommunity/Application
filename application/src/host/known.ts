/**
 * Whether a value of the host is one of `known`. A newer host can have others, whose type is `Unknown`, and what shows one
 * says what it does then.
 */
export function isOneOf<Known extends string>(known: readonly Known[], value: string | undefined): value is Known {
	return known.some((each) => each === value);
}
