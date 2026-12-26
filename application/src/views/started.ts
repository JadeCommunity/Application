import type { Families } from "../sessions/family";
import type { SessionView } from "./registry";
import type { Accessor } from "nsh";

import { layersIcon } from "@jade/icons";
import { t } from "nsh/i18n";

import { StartedPanel } from "../components/organisms/started-panel";
import { summarizeFamily } from "../components/summarize-family";
import { hasStartedView } from "../sessions/started";

/** The view of the sessions that one started. A session that is not among such ones has nothing to show in it. */
export function createStartedView(families: Accessor<Families>): SessionView {
	return {
		identifier: "started",
		icon: layersIcon,
		title: () => t("started.title"),
		content: StartedPanel,
		status: ({ identifier }) => {
			const counts = families().under.get(identifier)?.counts;

			return counts && { text: summarizeFamily(counts), isWaiting: counts.waiting > 0 };
		},
		isFor: (session) => hasStartedView(session, families()),
		fillsPage: true,
		isSingle: true,
	};
}
