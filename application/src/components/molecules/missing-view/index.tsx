import { puzzleIcon } from "@jade/icons";
import { t } from "nsh/i18n";

import { EmptyPage } from "../empty-state";

/** A view whose plugin does not run. It comes back by itself. */
export function MissingView() {
	return (
		<EmptyPage
			glyph={puzzleIcon}
			title={t("emptyState.missing.title")}
			text={t("emptyState.missing.text")}
			before={[t("emptyState.rail.chosen")]}
			after={[t("emptyState.rail.view")]}
		/>
	);
}
