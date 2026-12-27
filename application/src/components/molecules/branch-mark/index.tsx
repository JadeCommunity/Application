import type { ChangeMarks } from "jade-client";

import { Icon } from "@jade/components/icon";
import { SingleLine } from "@jade/components/single-line";
import { Tooltip } from "@jade/components/tooltip";
import { gitBranchIcon } from "@jade/icons";
import { Button } from "nsh/base";
import { t } from "nsh/i18n";

import { hasPlace } from "../../../changes/source";
import { describePlace } from "../../describe-place";
import { branchMarkClasses } from "./classes";

type BranchMarkProperties = {
	marks: ChangeMarks;

	/** Leaves the name to the tooltip, where the header has no room for it. */
	isShort: boolean;

	onPress: () => void;
};

/** Where a session works, in its header. A press opens what it changed. */
export function BranchMark(properties: BranchMarkProperties) {
	const classes = () => branchMarkClasses();
	const label = () => t("changes.open", { place: describePlace(properties.marks) ?? "" });

	return (
		<If when={hasPlace(properties.marks)}>
			<Button
				testID="branchMark"
				accessibilityLabel={label()}
				tooltip={<Tooltip label={label()} class={classes().whole()} />}
				class={classes().base()}
				onPress={properties.onPress}
			>
				<Icon glyph={gitBranchIcon} size={14} class={classes().icon()} />
				<If when={properties.isShort ? undefined : describePlace(properties.marks)}>
					{(place) => <SingleLine text={place()} class={classes().name()} onCutChange={() => {}} />}
				</If>
			</Button>
		</If>
	);
}
