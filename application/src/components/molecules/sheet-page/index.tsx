import type { JSX } from "nsh";

import { IconButton } from "@jade/components/icon-button";
import { xIcon } from "@jade/icons";
import { Scroll, View } from "nsh";
import { NavPage } from "nsh/base";

import { closeItem, HAS_SYSTEM_BUTTONS } from "../../header-items";
import { createSoftEdges, HAS_SOFT_EDGES } from "../../soft-edges";
import { sheetPageClasses } from "./classes";

type SheetPageProperties = {
	title: string;

	/** What the button that closes the sheet says. */
	closeLabel: string;
	onClose: () => void;

	/** What fills the page by itself, such as a view that scrolls. Without it, the children scroll under the header. */
	isWhole?: boolean;

	/** What fills the page goes on under the header and the lower edge, and keeps what it holds clear of both by itself. */
	fillsPage?: boolean;

	children?: JSX.Element;
};

/** A page of a sheet of a phone, in a `NavStack`: the header of the system with the way out, and what scrolls under it. */
export function SheetPage(properties: SheetPageProperties) {
	const classes = () => sheetPageClasses();
	const edges = createSoftEdges();

	return (
		<NavPage
			title={properties.title}
			headerTransparent
			headerRight={
				HAS_SYSTEM_BUTTONS ? undefined : (
					<IconButton icon={xIcon} label={properties.closeLabel} onPress={properties.onClose} />
				)
			}
			ios={{ headerRightItems: [closeItem(properties.closeLabel, properties.onClose)] }}
			class={classes().base()}
		>
			<If
				when={!properties.isWhole}
				else={<View class={properties.fillsPage ? classes().content() : classes().whole()}>{properties.children}</View>}
			>
				<Scroll ref={edges.keep} class={classes().content()} contentClass={classes().contentInside()}>
					{properties.children}
				</Scroll>
				<If when={HAS_SOFT_EDGES}>
					<View ios={edges.over("top")} class={classes().header()} style={{ pointerEvents: "none" }} />
				</If>
			</If>
		</NavPage>
	);
}
