/**
 * Whether two values say the same to the system, which takes them as data. What a person can press must not be made again with
 * each piece of an answer, because a finger that is on it then presses nothing. A function counts for nothing here, so one in
 * them has to read what it needs when it is called.
 */
export function looksSame<Value>(before: Value, after: Value): boolean {
	return JSON.stringify(before) === JSON.stringify(after);
}
