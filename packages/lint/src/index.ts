import { definePlugin } from "@oxlint/plugins";

import { noAbbreviations } from "./rules/no-abbreviations.ts";
import { noArrayFilterMap } from "./rules/no-array-filter-map.ts";
import { noChainedTypeAssertions } from "./rules/no-chained-type-assertions.ts";
import { noCommentedOutCode } from "./rules/no-commented-out-code.ts";
import { noConditionalEmptyObjectSpread } from "./rules/no-conditional-empty-object-spread.ts";
import { noElse } from "./rules/no-else.ts";
import { noFileLevelLintSuppression } from "./rules/no-file-level-lint-suppression.ts";
import { noInlinePropertiesType } from "./rules/no-inline-properties-type.ts";
import { noInlineTypeExports } from "./rules/no-inline-type-exports.ts";
import { noKnownValueWidening } from "./rules/no-known-value-widening.ts";
import { noObjectParameters } from "./rules/no-object-parameters.ts";
import { noReduceAccumulatorCopy } from "./rules/no-reduce-accumulator-copy.ts";
import { noRuntimeTypeof } from "./rules/no-runtime-typeof.ts";
import { noSectionComments } from "./rules/no-section-comments.ts";
import { noShapeInNames } from "./rules/no-shape-in-names.ts";
import { noSingleStatementBraces } from "./rules/no-single-statement-braces.ts";
import { noUnknownParameters } from "./rules/no-unknown-parameters.ts";
import { noUnknownReturns } from "./rules/no-unknown-returns.ts";
import { noUnknownTypeAliases } from "./rules/no-unknown-type-aliases.ts";
import { noUnsafeDictionaryType } from "./rules/no-unsafe-dictionary-type.ts";
import { preferEarlyContinue } from "./rules/prefer-early-continue.ts";
import { preferGuardClause } from "./rules/prefer-guard-clause.ts";
import { preferTypeAlias } from "./rules/prefer-type-alias.ts";
import { requireBlankLineAfterMultilineStatement } from "./rules/require-blank-line-after-multiline-statement.ts";
import { requireBlankLineBeforeComment } from "./rules/require-blank-line-before-comment.ts";
import { requireBlankLineBeforeControlFlow } from "./rules/require-blank-line-before-control-flow.ts";
import { requireBlankLineBeforeReturn } from "./rules/require-blank-line-before-return.ts";
import { requireBlankLineBetweenMethods } from "./rules/require-blank-line-between-methods.ts";
import { requireBlankLineBetweenTopLevelDeclarations } from "./rules/require-blank-line-between-top-level-declarations.ts";
import { requireLintSuppressionReason } from "./rules/require-lint-suppression-reason.ts";
import { requireSquircleCorners } from "./rules/require-squircle-corners.ts";

/**
 * slopblock's TypeScript rules (https://github.com/ceopaludetto/slopblock) that oxlint and oxfmt do not cover natively,
 * and `require-squircle-corners`, which is Jade's own (D-0125).
 */
export const plugin = definePlugin({
	meta: { name: "slopblock" },
	rules: {
		"no-abbreviations": noAbbreviations,
		"no-array-filter-map": noArrayFilterMap,
		"no-chained-type-assertions": noChainedTypeAssertions,
		"no-commented-out-code": noCommentedOutCode,
		"no-conditional-empty-object-spread": noConditionalEmptyObjectSpread,
		"no-else": noElse,
		"no-file-level-lint-suppression": noFileLevelLintSuppression,
		"no-inline-properties-type": noInlinePropertiesType,
		"no-inline-type-exports": noInlineTypeExports,
		"no-known-value-widening": noKnownValueWidening,
		"no-object-parameters": noObjectParameters,
		"no-reduce-accumulator-copy": noReduceAccumulatorCopy,
		"no-runtime-typeof": noRuntimeTypeof,
		"no-section-comments": noSectionComments,
		"no-shape-in-names": noShapeInNames,
		"no-single-statement-braces": noSingleStatementBraces,
		"no-unknown-parameters": noUnknownParameters,
		"no-unknown-returns": noUnknownReturns,
		"no-unknown-type-aliases": noUnknownTypeAliases,
		"no-unsafe-dictionary-type": noUnsafeDictionaryType,
		"prefer-early-continue": preferEarlyContinue,
		"prefer-guard-clause": preferGuardClause,
		"prefer-type-alias": preferTypeAlias,
		"require-blank-line-after-multiline-statement": requireBlankLineAfterMultilineStatement,
		"require-blank-line-before-comment": requireBlankLineBeforeComment,
		"require-blank-line-before-control-flow": requireBlankLineBeforeControlFlow,
		"require-blank-line-before-return": requireBlankLineBeforeReturn,
		"require-blank-line-between-methods": requireBlankLineBetweenMethods,
		"require-blank-line-between-top-level-declarations": requireBlankLineBetweenTopLevelDeclarations,
		"require-lint-suppression-reason": requireLintSuppressionReason,
		"require-squircle-corners": requireSquircleCorners,
	},
});

// oxlint-disable-next-line import/no-default-export -- oxlint loads a JS plugin from its module's default export
export default plugin;
