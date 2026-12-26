import type { EmptyStateProperties } from "./types";

import { Button } from "@jade/components/button";
import { Icon } from "@jade/components/icon";
import { platform, Scroll, signal, Text, View } from "nsh";

import { StateMark } from "../../atoms/state-mark";
import { SystemButton } from "../../atoms/system-button";
import { emptyPageClasses, emptyStateClasses } from "./classes";

export type { EmptyAction, EmptyStateProperties } from "./types";

/** The size of the sign, in points. */
const SIGN = platform.desktop ? 28 : 44;

/** In a room lower than this, in points, the words and the buttons need all of it. */
const LOW_ROOM = 320;

/**
 * What a place shows while it has nothing (T-0238): a sign, what is not there and why, and the next step, in the middle as
 * iOS does it. A fault is the same with an amber sign, and its next step has the mint, because it brings something back.
 */
export function EmptyState(properties: EmptyStateProperties) {
	const isFault = () => properties.tone === "fault";
	const classes = () => emptyStateClasses({ place: properties.place, isFault: isFault() });

	return (
		<View testID={properties.testID ?? "emptyState"} class={classes().base()}>
			<If
				when={properties.tone === "working"}
				else={
					<If when={!properties.withoutSign}>
						<View testID="emptySign" class={classes().sign()}>
							<Icon glyph={properties.glyph} size={SIGN} class={classes().icon()} />
						</View>
					</If>
				}
			>
				<StateMark standing="working" />
			</If>
			<View selectable class={classes().texts()}>
				<Text role="header" accessibilityLevel={2} class={classes().title()}>
					{properties.title}
				</Text>
				<If when={properties.text}>{(text) => <Text class={classes().text()}>{text()}</Text>}</If>
			</View>
			<If when={properties.children}>{(more) => <View class={classes().more()}>{more()}</View>}</If>
			<If when={(properties.actions?.length ?? 0) > 0}>
				<View class={classes().actions()}>
					<Each of={properties.actions ?? []} key={(action) => action.name}>
						{(action, index) =>
							platform.desktop ? (
								<Button
									label={action().label}
									variant={index() === 0 && isFault() ? "primary" : "secondary"}
									onPress={() => action().run()}
								/>
							) : (
								<SystemButton
									testID={action().name}
									tone={index() === 0 && isFault() ? "prominent" : "quiet"}
									label={action().label}
									title={action().label}
									symbol={action().symbol}
									glyph={action().glyph}
									onPress={() => action().run()}
								/>
							)
						}
					</Each>
				</View>
			</If>
		</View>
	);
}

/** The same alone in a page, which scrolls once it is higher than that. */
export function EmptyPage(properties: Omit<EmptyStateProperties, "place" | "withoutSign">) {
	const classes = () => emptyPageClasses();
	const isLow = signal(false);

	return (
		<Scroll
			class={classes().base()}
			contentClass={classes().content()}
			onLayout={({ bounds }) => isLow.set(bounds.size.height < LOW_ROOM)}
		>
			<EmptyState {...properties} place="page" withoutSign={isLow()} />
		</Scroll>
	);
}
