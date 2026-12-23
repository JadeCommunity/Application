import { noReduceAccumulatorCopy } from "../../src/rules/no-reduce-accumulator-copy.ts";
import { tester } from "../utilities/tester.ts";

tester.run("no-reduce-accumulator-copy", noReduceAccumulatorCopy, {
	valid: [
		`items.reduce((accumulator, item) => {
	accumulator.push(item);
	return accumulator;
}, []);`,
		`items.reduce((accumulator, item) => Object.assign(accumulator, item), {});`,
		`items.reduce((accumulator, item) => [...item.children, accumulator.length], []);`,
		// oxc/no-accumulating-spread reports the spreads of slopblock's invalid cases, so this rule leaves them alone.
		`items.reduce((accumulator, item) => [...accumulator, item], []);`,
		`items.reduce((accumulator, item) => ({ ...accumulator, [item.id]: item }), {});`,
		`items.reduce((accumulator, item) => items.map((other) => accumulator.concat(other)), []);`,
		`function merge(accumulator: Item[]) {
	return accumulator.concat(extra);
}`,
	],
	invalid: [
		{
			code: `items.reduceRight((accumulator: Item[], item) => accumulator.toSorted(compare), []);`,
			errors: [{ messageId: "no-reduce-accumulator-copy" }],
		},
		{
			code: `items.reduce(function (accumulator, item) {
	return Array.from(accumulator);
}, []);`,
			errors: [{ messageId: "no-reduce-accumulator-copy" }],
		},
		{
			code: `items.reduce((accumulator, item) => Object.assign({}, accumulator, { [item.id]: item }), {});`,
			errors: [{ messageId: "no-reduce-accumulator-copy" }],
		},
		{
			code: `items.reduce((accumulator, item) => accumulator.concat([item]), []);`,
			errors: [{ messageId: "no-reduce-accumulator-copy" }],
		},
		{
			code: `items.reduce((accumulator, item) => {
	const next = accumulator.slice();
	next.push(item);
	return next;
}, []);`,
			errors: [{ messageId: "no-reduce-accumulator-copy" }],
		},
	],
});
