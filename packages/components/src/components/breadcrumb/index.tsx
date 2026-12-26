import type { JSX, ViewRef } from "nsh";

import { ellipsisIcon } from "@jade/icons";
import { computed, fontScale, signal, Text, View } from "nsh";
import { Link, Menu, MenuItem } from "nsh/base";

import { IconButton } from "../icon-button";
import { SingleLine } from "../single-line";
import { Tooltip } from "../tooltip";
import { breadcrumbClasses } from "./classes";
import { foldPath, isShortTitle, LEAST_WIDTH } from "./fold";

/** A place on the way to the one where the person is. */
export type BreadcrumbPart = {
	/** Tells it from the others of the path. Its view stays while the path gets longer or shorter. */
	identifier: string;

	title: string;

	/** Goes back to the place. A part without it only says what the others belong to. That of the last one is not used. */
	onPress?: () => void;

	/** Takes the element of the link, such as to focus it. */
	ref?: (element: ViewRef) => void;
};

type BreadcrumbProperties = {
	/** The places from the outermost to the one where the person is, which is always there. */
	parts: readonly BreadcrumbPart[];

	/** What stands before the path, such as the mark of its first part. It stays while that has no room. */
	start?: JSX.Element;

	/** What the path is, for screen readers. */
	label: string;

	/** The label of the button that lists the parts without room. */
	moreLabel: string;

	/** Where the path sits in its parent, as classes of layout. It has to give the path a width, for its parts to share. */
	class?: string;
};

type PartProperties = {
	part: BreadcrumbPart;
	onCutChange: (isCut: boolean) => void;
};

/** A part that is not the last one, with the slash after it. */
function Part(properties: PartProperties) {
	const isShort = () => isShortTitle(properties.part.title);
	const classes = () => breadcrumbClasses({ pressable: properties.part.onPress !== undefined, isShort: isShort() });
	const least = () => ({ minWidth: isShort() ? undefined : LEAST_WIDTH * fontScale() });

	const isCut = signal(false);
	const title = () => (
		<SingleLine
			text={properties.part.title}
			class={classes().partTitle()}
			onCutChange={(cut) => {
				isCut.set(cut);
				properties.onCutChange(cut);
			}}
		/>
	);

	// That of the whole path does not show over a link, nor for the keyboard.
	const tooltip = <Tooltip label={properties.part.title} disabled={!isCut()} class={classes().whole()} />;

	return (
		<>
			<If
				when={properties.part.onPress}
				else={
					<View class={classes().part()} style={least()}>
						{title()}
					</View>
				}
			>
				{(press) => (
					<Link
						ref={(element) => properties.part.ref?.(element)}
						tooltip={tooltip}
						class={classes().part()}
						style={least()}
						onPress={() => press()()}
					>
						{title()}
					</Link>
				)}
			</If>
			<Separator />
		</>
	);
}

function Separator() {
	return (
		<Text accessibilityElementsHidden class={breadcrumbClasses().separator()}>
			/
		</Text>
	);
}

type HiddenPartsProperties = Pick<BreadcrumbProperties, "parts"> & {
	label: string;
};

/** The button in the place of the parts without room, which lists them. */
function HiddenParts(properties: HiddenPartsProperties) {
	const classes = () => breadcrumbClasses();
	const listed = signal(false);

	return (
		<>
			<Menu
				trigger={
					<IconButton
						icon={ellipsisIcon}
						label={properties.label}
						expanded={listed()}
						class={classes().more()}
						onPress={() => {}}
					/>
				}
				open={listed()}
				onOpenChange={({ open }) => listed.set(open)}
				offset={4}
				popupClass={classes().popup()}
				popupEndingClass={classes().popupEnding()}
			>
				<Each of={properties.parts} key={(part) => part.identifier}>
					{(part) => (
						<MenuItem disabled={!part().onPress} class={classes().item()} onSelect={() => part().onPress?.()}>
							<Text class={classes().itemTitle()}>{part().title}</Text>
						</MenuItem>
					)}
				</Each>
			</Menu>
			<Separator />
		</>
	);
}

/**
 * Where the person is, in one line: the places on the way and then the one that is open, with a slash between them. A
 * press on a place goes back to it. A path without the room folds in its middle, into a button that lists the rest, and a
 * tooltip shows all of it while a part is cut or hidden.
 */
export function Breadcrumb(properties: BreadcrumbProperties) {
	const classes = () => breadcrumbClasses();
	const width = signal(Number.POSITIVE_INFINITY);
	const parts = computed(() => properties.parts);
	const path = computed(() => foldPath(parts(), width(), fontScale()));
	const last = () => parts()[parts().length - 1];

	const isFolded = () => path().hidden.length > 0;

	const cut = signal<ReadonlySet<string>>(new Set());
	const setCut = (identifier: string, isCut: boolean) => {
		if (cut().has(identifier) !== isCut)
			cut.update(
				(others) => new Set(isCut ? [...others, identifier] : [...others].filter((other) => other !== identifier)),
			);
	};
	const isWhole = () => !isFolded() && !parts().some(({ identifier }) => cut().has(identifier));

	const partsOf = (shown: () => readonly BreadcrumbPart[]) => (
		<Each of={shown()} key={(part) => part.identifier}>
			{(part) => <Part part={part()} onCutChange={(isCut) => setCut(part().identifier, isCut)} />}
		</Each>
	);

	return (
		<View
			role="navigation"
			accessibilityLabel={properties.label}
			class={classes().base({ class: properties.class })}
			tooltip={
				<Tooltip
					label={parts()
						.map(({ title }) => title)
						.join(" / ")}
					disabled={isWhole()}
					class={classes().whole()}
				/>
			}
		>
			{properties.start}
			<View class={classes().parts()} onLayout={({ bounds }) => width.set(bounds.size.width)}>
				{partsOf(() => path().start)}
				<If when={isFolded()}>
					<HiddenParts parts={path().hidden} label={properties.moreLabel} />
				</If>
				{partsOf(() => path().end.slice(0, -1))}
				<View
					accessible
					role="header"
					accessibilityState={{ current: "page" }}
					class={breadcrumbClasses({ isShort: isShortTitle(last().title) }).current()}
				>
					<SingleLine
						text={last().title}
						class={classes().currentTitle()}
						onCutChange={(isCut) => setCut(last().identifier, isCut)}
					/>
				</View>
			</View>
		</View>
	);
}
