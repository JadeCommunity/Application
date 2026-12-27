import type { LineComments } from "../changes/comments";
import type { ChangesSource } from "../changes/source";
import type { SessionView } from "./registry";

import { fileDiffIcon } from "@jade/icons";
import { t } from "nsh/i18n";

import { describePlace } from "../components/describe-place";
import { ChangesPanel } from "../components/organisms/changes-panel";

/** The view of the changes that a plugin gives. Jade draws it, so it has the words and the icon of Jade (D-0175). */
export function createChangesView(plugin: string, source: ChangesSource, comments: LineComments): SessionView {
	return {
		identifier: `changes/${plugin}`,
		icon: fileDiffIcon,
		title: () => t("changes.title"),
		content: (properties) => (
			<ChangesPanel
				session={properties.session}
				isShown={properties.isShown}
				plugin={plugin}
				source={source}
				comments={comments}
			/>
		),
		status: ({ marks }) => {
			const place = marks && describePlace(marks);

			return place === undefined ? undefined : { text: place };
		},
		fillsPage: true,
		isSingle: true,
	};
}
