import { puzzleIcon } from "@jade/icons";
import { t } from "nsh/i18n";

import { EmptyPage } from "../empty-state";

/** In the place of a view whose plugin does not run. The view comes back by itself. */
export function MissingView() {
	return <EmptyPage glyph={puzzleIcon} title={t("emptyState.missing.title")} text={t("emptyState.missing.text")} />;
}
