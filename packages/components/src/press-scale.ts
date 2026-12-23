/**
 * The answer of a button to a press, as classes for the `base` of its `tv`: it shrinks to 0.96 in 150 ms (better-motion).
 * NSH skips `active:` on a disabled one, and with less motion only the color answers.
 */
export const pressScale =
	"transition-transform duration-150 ease-out active:scale-[0.96] motion-reduce:active:scale-100";
