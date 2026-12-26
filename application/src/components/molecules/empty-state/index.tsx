import type { EmptyAction, EmptyStateProperties } from "./types";

import { Button } from "@jade/components/button";
import { Icon } from "@jade/components/icon";
import { checkIcon } from "@jade/icons";
import { platform, Scroll, Text, View } from "nsh";

import { StateMark } from "../../atoms/state-mark";
import { SystemButton } from "../../atoms/system-button";
import { emptyPageClasses, emptyStateClasses } from "./classes";
import { emptyVariant } from "./variant";

export type { EmptyAction, EmptyStateProperties } from "./types";

const isPhone = !platform.desktop;

/** An empty ring where nothing is, the amber of what needs the person, or the ring of what works. */
function Mark(properties: Pick<EmptyStateProperties, "tone">) {
	return (
		<If when={properties.tone} else={<View class={emptyStateClasses().ring()} />}>
			<StateMark standing={properties.tone === "fault" ? "waiting" : "working"} />
		</If>
	);
}

type ActionsProperties = { actions?: readonly EmptyAction[]; tone?: EmptyStateProperties["tone"]; class?: string };

/** What the person can do. The mint is only for a fault, whose next step brings something back to life. */
function Actions(properties: ActionsProperties) {
	const classes = () => emptyStateClasses();
	const isNext = (index: number) => index === 0 && properties.tone === "fault";

	return (
		<If when={(properties.actions?.length ?? 0) > 0}>
			<View class={classes().actions({ class: properties.class })}>
				<Each of={properties.actions ?? []} key={(action) => action.symbol}>
					{(action, index) =>
						isPhone ? (
							<SystemButton
								testID={action().symbol}
								tone={isNext(index()) ? "prominent" : "quiet"}
								label={action().label}
								title={action().label}
								symbol={action().symbol}
								glyph={action().glyph}
								onPress={() => action().run()}
							/>
						) : (
							<Button
								label={action().label}
								variant={isNext(index()) ? "primary" : "secondary"}
								onPress={() => action().run()}
							/>
						)
					}
				</Each>
			</View>
		</If>
	);
}

/** In the place of the first row, with the look of what will stand there. */
function FirstRow(properties: EmptyStateProperties) {
	const classes = () => emptyStateClasses({ place: properties.place, touch: isPhone });

	return (
		<View class={classes().row()}>
			<View class={classes().rowMark()}>
				<Mark tone={properties.tone} />
			</View>
			<View class={classes().rowTexts()}>
				<Text role="header" accessibilityLevel={2} class={classes().title()}>
					{properties.title}
				</Text>
				<If when={properties.text}>{(text) => <Text class={classes().text()}>{text()}</Text>}</If>
				{properties.children}
				<Actions actions={properties.actions} tone={properties.tone} class={classes().rowActions()} />
			</View>
		</View>
	);
}

/** On the rail of Jade: what is there already, what is missing now, and what comes after it. */
function Rail(properties: EmptyStateProperties) {
	const classes = () => emptyStateClasses({ place: properties.place, touch: isPhone });
	const middle = isPhone ? 12 : 10;
	const before = () => properties.before ?? [];
	const after = () => properties.after ?? [];

	/** The part of the line that a step has: from the one over it, and to the one under it. */
	const line = (isFirst: boolean, isLast: boolean) => (
		<>
			<If when={!isFirst}>
				<View class={classes().stepLine()} style={{ top: 0, height: middle - 8 }} />
			</If>
			<If when={!isLast}>
				<View class={classes().stepLine()} style={{ top: middle + 8, bottom: 0 }} />
			</If>
		</>
	);

	return (
		<View class={classes().steps()}>
			<Each of={before()} key={(label) => label}>
				{(label, index) => (
					<View class={classes().step({ class: "pb-2" })}>
						{line(index() === 0, false)}
						<View class={classes().stepMark()}>
							<Icon glyph={checkIcon} size={12} class="text-tertiary" />
						</View>
						<Text class={classes().stepLabel()}>{label()}</Text>
					</View>
				)}
			</Each>
			<View class={classes().step()}>
				{line(before().length === 0, after().length === 0)}
				<View class={classes().stepMark()}>
					<Mark tone={properties.tone} />
				</View>
				<View class={classes().stepTexts()}>
					<Text role="header" accessibilityLevel={2} class={classes().title()}>
						{properties.title}
					</Text>
					<If when={properties.text}>{(text) => <Text class={classes().text()}>{text()}</Text>}</If>
					{properties.children}
					<Actions actions={properties.actions} tone={properties.tone} class={classes().rowActions()} />
				</View>
			</View>
			<Each of={after()} key={(label) => label}>
				{(label, index) => (
					<View class={classes().step({ class: index() < after().length - 1 ? "pb-2" : undefined })}>
						{line(false, index() === after().length - 1)}
						<View class={classes().stepMark()}>
							<View class={classes().dot()} />
						</View>
						<Text class={classes().stepLater()}>{label()}</Text>
					</View>
				)}
			</Each>
		</View>
	);
}

/** In the middle, with a sign over it, as iOS tells that a page has nothing. */
function Centre(properties: EmptyStateProperties) {
	const classes = () => emptyStateClasses({ place: properties.place, touch: isPhone });

	return (
		<View class={classes().centre()}>
			<If
				when={properties.tone === "working"}
				else={<Icon glyph={properties.glyph} size={isPhone ? 44 : 28} class={classes().centreIcon()} />}
			>
				<StateMark standing="working" />
			</If>
			<View class={classes().centreTexts()}>
				<Text role="header" accessibilityLevel={2} class={classes().title({ class: classes().centreTitle() })}>
					{properties.title}
				</Text>
				<If when={properties.text}>
					{(text) => <Text class={classes().text({ class: classes().centreText() })}>{text()}</Text>}
				</If>
			</View>
			{properties.children}
			<Actions actions={properties.actions} tone={properties.tone} class="justify-center" />
		</View>
	);
}

/** What a place shows while it has nothing: what is not there and why, and the next step. */
export function EmptyState(properties: EmptyStateProperties) {
	return (
		<If
			when={emptyVariant() === "firstRow"}
			else={
				<If when={emptyVariant() === "rail"} else={<Centre {...properties} />}>
					<Rail {...properties} />
				</If>
			}
		>
			<FirstRow {...properties} />
		</If>
	);
}

/** The same alone in a page, which scrolls once it is higher than that. */
export function EmptyPage(properties: Omit<EmptyStateProperties, "place">) {
	const classes = () => emptyPageClasses({ isInMiddle: emptyVariant() !== "firstRow" });

	return (
		<Scroll class={classes().base()} contentClass={classes().content()}>
			<EmptyState {...properties} place="page" />
		</Scroll>
	);
}
