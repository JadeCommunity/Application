import { describe, it } from "bun:test";

import { RuleTester } from "oxlint/plugins-dev";

RuleTester.describe = describe;

// RuleTester reads `it.only`, and Bun throws for that in CI.
RuleTester.it = (name, run) => it(name, run);

/** Runs rule tests as bun tests, parsing every case as TSX like slopblock does. */
export const tester = new RuleTester({ languageOptions: { parserOptions: { lang: "tsx" } } });
