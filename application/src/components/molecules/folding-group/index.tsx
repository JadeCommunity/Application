import type { JSX, ViewRef } from "nsh";

import { Icon } from "@jade/components/icon";
import { chevronRightIcon } from "@jade/icons";
import { platform, Text, View } from "nsh";
import { Accordion, AccordionHeader, AccordionItem, AccordionPanel, AccordionTrigger } from "nsh/base";
import { t } from "nsh/i18n";

import { formatCount } from "../../../sessions/format";
import { spring } from "../../motion";
import { foldingGroupClasses } from "./classes";

// better-motion: 0.3 s is its spring for something small. The list is long, but its rows come in where they stand.
const FOLDING_SECONDS = 0.3;

const GROUP = "group";

type FoldingGroupProperties = {
	label: string;

	/** How many rows it holds, which it shows folded and open. */
	count: number;

	open: boolean;

	/** Whether the open session is in it. The heading has its mark while the row is out of sight. */
	holdsOpen: boolean;

	/** Keeps the group open and takes the button from its heading, as a search does. */
	fixed: boolean;

	/** Whether Tab stops at the heading. */
	focusable: boolean;

	/** Takes the element that folds the group, such as to focus it. */
	ref: (element: ViewRef) => void;

	onOpenChange: (open: boolean) => void;

	/** The rows. */
	children: JSX.Element;
};

/** A group of the list whose heading folds it. */
export function FoldingGroup(properties: FoldingGroupProperties) {
	const isOpen = () => properties.open || properties.fixed;
	const marked = () => properties.holdsOpen && !isOpen();
	const classes = () => foldingGroupClasses({ holdsOpen: marked(), touch: !platform.desktop });
	const count = () => formatCount(properties.count);

	/** What a screen reader says in the place of the label and the count, because it does not see the mark. */
	const markedName = () =>
		marked() ? t("sessionList.holdsOpen", { group: properties.label, count: count() }) : undefined;

	return (
		<Accordion
			value={isOpen() ? [GROUP] : []}
			class={classes().base()}
			onChange={() => properties.onOpenChange(!properties.open)}
		>
			<AccordionItem value={GROUP}>
				<AccordionHeader level={2} class={classes().heading()}>
					<If
						when={properties.fixed}
						else={
							<AccordionTrigger
								ref={properties.ref}
								accessibilityLabel={markedName()}
								focusable={properties.focusable}
								class={classes().trigger()}
							>
								<Text class={classes().label()}>{properties.label}</Text>
								<Text class={classes().count()}>{count()}</Text>
								<Icon glyph={chevronRightIcon} size={14} class={classes().chevron()} />
							</AccordionTrigger>
						}
					>
						<View class={classes().fixed()}>
							<Text class={classes().label()}>{properties.label}</Text>
							<Text class={classes().count()}>{count()}</Text>
						</View>
					</If>
				</AccordionHeader>
				<AccordionPanel reveal revealSpring={spring(FOLDING_SECONDS)} accessibilityLabel={properties.label}>
					{properties.children}
				</AccordionPanel>
			</AccordionItem>
		</Accordion>
	);
}
