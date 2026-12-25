import type { PermissionRequest } from "../../../sessions/requests";
import type { KnownPart } from "./content";
import type { ViewRef } from "nsh";

import { Icon } from "@jade/components/icon";
import { triangleAlertIcon } from "@jade/icons";
import { inputModality, Text, View } from "nsh";
import { t } from "nsh/i18n";

import { formatCount } from "../../../sessions/format";
import { FormattedText } from "../formatted-text";
import { CodeBlock } from "../formatted-text/code-block";
import { Change } from "../step-details/change";
import { requestCardClasses } from "./classes";
import { describeGaps, describePart, describeScope, isKnown } from "./content";

type PermissionDetailsProperties = {
	request: PermissionRequest;

	/** The height of what scrolls around it, in points. */
	room: number;
};

/**
 * What the person allows: the whole command or the name of the tool, with the change, the plan or the arguments that go
 * with it. What does not show comes first, because the answers are always in sight and the end of a long change is not.
 */
export function PermissionDetails(properties: PermissionDetailsProperties) {
	const classes = () => requestCardClasses();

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
			<View class={classes().command()}>
				<Text accessibilityLabel={properties.request.title} class={classes().commandText()}>
					{keepFlagsWhole(properties.request.title)}
				</Text>
			</View>
			<Each of={properties.request.content.filter(isKnown)} key={(_, index) => String(index)}>
				{(part) => <Part part={part()} title={properties.request.title} room={properties.room} />}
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
};

function Part(properties: PartProperties) {
	const classes = () => requestCardClasses();
	const change = () => (properties.part.kind === "change" ? properties.part : undefined);
	const plan = () => (properties.part.kind === "plan" ? properties.part.text : undefined);
	const code = () => (properties.part.kind === "arguments" ? properties.part.text : undefined);

	return (
		// The lines of a change have its name.
		<View
			role="group"
			accessibilityLabel={change() ? undefined : describePart(properties.part)}
			class={classes().part()}
		>
			<If when={change()}>
				{(proposed) => (
					<>
						<If when={describeScope(proposed())}>{(scope) => <Text class={classes().noteText()}>{scope()}</Text>}</If>
						<Change
							change={{ ...proposed(), oldText: proposed().oldText ?? undefined }}
							path={properties.title.endsWith(` ${proposed().path}`) ? undefined : proposed().path}
							reading={{ label: describePart(proposed()), room: properties.room }}
						/>
					</>
				)}
			</If>
			<If when={plan()}>{(text) => <FormattedText text={text()} class={classes().plan()} onReach={bringInSight} />}</If>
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
