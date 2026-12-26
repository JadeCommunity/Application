import type { JSX } from "nsh";

import { createNavStack, NavStack } from "nsh/base";
import { t } from "nsh/i18n";

import { LastingDialog } from "../../atoms/lasting-dialog";
import { SheetPage } from "../sheet-page";
import { choiceSheetClasses } from "./classes";

type ChoiceSheetProperties = {
	/** What the person chooses. */
	title: string;

	open: boolean;
	onClose: () => void;

	/** The lists of the choices. They are made each time that the sheet opens. */
	children?: JSX.Element;
};

/**
 * A sheet of a phone over half of the screen, for a choice that a menu has no room for: one of many, or one that needs a
 * sentence to be understood. It grows to the whole screen under a finger.
 */
export function ChoiceSheet(properties: ChoiceSheetProperties) {
	const classes = () => choiceSheetClasses();

	return (
		<LastingDialog
			open={properties.open}
			animation="slide"
			presentation="pageSheet"
			detents={["medium", "large"]}
			grabber
			accessibilityLabel={properties.title}
			class={classes().base()}
			onOpenChange={({ open }) => {
				if (!open) properties.onClose();
			}}
		>
			<NavStack state={createNavStack(["choice"])} class={classes().base()}>
				{() => (
					<SheetPage title={properties.title} closeLabel={t("choiceSheet.close")} onClose={properties.onClose}>
						{properties.children}
					</SheetPage>
				)}
			</NavStack>
		</LastingDialog>
	);
}
