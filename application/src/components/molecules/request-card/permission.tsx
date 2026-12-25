import type { KnownPart } from "./content";
import type { PermissionRequest } from "jade-client";
import type { Bounds, ViewRef } from "nsh";

import { Icon } from "@jade/components/icon";
import { triangleAlertIcon } from "@jade/icons";
import { computed, inputModality, Text, View } from "nsh";
import { t } from "nsh/i18n";

import { isBlank, markHidden, showHidden } from "../../../hidden-characters";
import { formatCount } from "../../../sessions/format";
import { FormattedText } from "../formatted-text";
import { CodeBlock } from "../formatted-text/code-block";
import { Change } from "../step-details/change";
import { requestCardClasses } from "./classes";
import { describeGaps, describePart, describeScope, isKnown, showChange, showPlan } from "./content";

type PermissionDetailsProperties = {
	request: PermissionRequest;

	/** The height of what scrolls around it, in points. */
	room: number;

	/** The layout gave the command its place, or the first part that goes with it. */
	onPlace: (what: "command" | "part", bounds: Bounds) => void;
};

/**
 * What the person allows: the whole command or the name of the tool, with the change, the plan or the arguments that go
 * with it. What does not show comes first, because the answers are always in sight and the end of a long change is not.
 */
export function PermissionDetails(properties: PermissionDetailsProperties) {
	const classes = () => requestCardClasses();
	const name = () => (isBlank(properties.request.title) ? t("request.unnamed") : properties.request.title);
	const parts = computed(() => (properties.request.content ?? []).filter(isKnown));

	return (
		<>
			<Each of={describeGaps(properties.request)} key={(text) => text}>
				{(text) => (
					<View class={classes().note()}>
						<Icon glyph={triangleAlertIcon} class={classes().failureIcon()} />
						<Text class={classes().failureText()}>{text()}</Text>
					</View>
				)}
			</Each>
			<View
				testID="requestCommand"
				class={classes().command()}
				onLayout={({ bounds }) => properties.onPlace("command", bounds)}
			>
				<Text accessibilityLabel={showHidden(name())} class={classes().commandText()}>
					<Each of={markHidden(name())} key={(_, index) => String(index)}>
						{(piece) => (
							<Text class={piece().isMark ? classes().mark() : undefined}>{keepFlagsWhole(piece().text)}</Text>
						)}
					</Each>
				</Text>
			</View>
			<Each of={parts()} key={(_, index) => String(index)}>
				{(part, index) => (
					<Part
						part={part()}
						title={properties.request.title}
						room={properties.room}
						onPlace={index() === 0 ? (bounds) => properties.onPlace("part", bounds) : undefined}
					/>
				)}
			</Each>
		</>
	);
}

type PartProperties = {
	part: KnownPart;

	/** The title of the request, which can end with the path of a change already. */
	title: string;

	/** The height of what scrolls around it, in points. */
	room: number;

	onPlace?: (bounds: Bounds) => void;
};

function Part(properties: PartProperties) {
	const classes = () => requestCardClasses();
	const change = computed(() => (properties.part.type === "change" ? showChange(properties.part) : undefined));
	const plan = () => (properties.part.type === "plan" ? showPlan(properties.part.text) : undefined);
	const code = () => (properties.part.type === "arguments" ? showHidden(properties.part.text) : undefined);

	return (
		// The lines of a change have its name.
		<View
			role="group"
			accessibilityLabel={change() ? undefined : describePart(properties.part)}
			class={classes().part()}
			onLayout={({ bounds }) => properties.onPlace?.(bounds)}
		>
			<If when={change()}>
				{(proposed) => (
					<>
						<If when={describeScope(proposed())}>{(scope) => <Text class={classes().noteText()}>{scope()}</Text>}</If>
						<Change
							change={proposed()}
							path={showHidden(properties.title).endsWith(` ${proposed().path}`) ? undefined : proposed().path}
							label={describePart(proposed())}
							room={properties.room}
						/>
					</>
				)}
			</If>
			<If when={plan()}>
				{(text) => <FormattedText text={text()} showsAll class={classes().plan()} onReach={bringInSight} />}
			</If>
			<If when={code()}>
				{(text) => <CodeBlock code={{ language: "json", code: text() }} class={classes().code()} wraps />}
			</If>
			<If when={properties.part.charactersLeftOut}>
				{(characters) => (
					<Text class={classes().noteText()}>
						{t("request.content.cutHere", { characters: formatCount(characters()) })}
					</Text>
				)}
			</If>
		</View>
	);
}

/** Shows a block that the keyboard came to, which can be under the edge of what scrolls around it. */
function bringInSight(block: ViewRef) {
	if (inputModality() === "keyboard") block.reveal({ vertical: "nearest", animated: false });
}

/**
 * NSH wraps a line after a hyphen, which leaves the `--` of a flag alone at its end. A word joiner forbids that.
 * It would also be in what the person copies, so the text cannot be selected.
 */
function keepFlagsWhole(command: string): string {
	return command.replaceAll("-", "-\u2060");
}
