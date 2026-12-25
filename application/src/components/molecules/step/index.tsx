import type { Step as StepContent, StepForm } from "../../../sessions/transcript";
import type { ViewRef } from "nsh";

import { computed, signal, Text, View } from "nsh";
import { t } from "nsh/i18n";

import { isOngoing } from "../../../sessions/step-rows";
import { OpeningLine } from "../opening-line";
import { StepDetails } from "../step-details";
import { hasDetails } from "../step-details/output";
import { stepClasses } from "./classes";
import { countSteps, describeStep, hiddenTextOf, nameStep, stateOf, wholeTitleOf } from "./look";
import { StepOutcome } from "./outcome";
import { createWaiting } from "./waiting";
import { StepWords } from "./words";

type StepProperties = {
	step: StepContent;

	/** The folder of the project of the session. */
	folder?: string;

	/** Whether it is a thought that the agent writes now. */
	isWritten: boolean;

	/** Whether the turn stands still until the person answers. */
	waitsForPerson: boolean;

	/** How many steps ran in it. */
	count: number;

	/**
	 * Stands for the line of the step when that is the only one of its run, and says whether it cuts what it says. The step then
	 * only shows what it holds.
	 */
	lineOfRun?: { isCut: boolean };

	/** The form that the person chose for it, if they did. */
	chosen?: StepForm;
	onChoose: (form: StepForm) => void;

	/** Takes its line, such as to focus it. */
	ref?: (line: ViewRef) => void;

	/** The focus came to the line, or to a part of what it holds. */
	onReach: (line: ViewRef) => void;
};

/** Something that the agent did, on one line that opens: what it thought, or a tool call with what came of it. */
export function Step(properties: StepProperties) {
	const isCut = signal(false);
	const isWaiting = createWaiting(() => properties.step);

	// A script loses its line only to its first tool.
	const isBlank = () => isWaiting() && properties.count === 0;
	const isOpen = () => properties.lineOfRun !== undefined || properties.chosen === "whole";
	const isNow = () => properties.isWritten || (isOngoing(properties.step) && !properties.waitsForPerson);
	const description = computed(() => describeStep(properties.step, properties.folder, properties.isWritten));
	const wholeTitle = computed(() =>
		wholeTitleOf(properties.step, description(), properties.lineOfRun?.isCut ?? isCut()),
	);
	const opens = computed(() => hasDetails(properties.step) || wholeTitle() !== undefined);

	const label = () => {
		const title = nameStep(description());
		const state = stateOf(properties.step, properties.waitsForPerson);

		return state ? t("step.label", { title, state }) : title;
	};

	const classes = () => stepClasses({ isBlank: isBlank() });

	return (
		<View class={classes().base()}>
			<If when={!properties.lineOfRun}>
				<OpeningLine
					testID="step"
					label={label()}
					hint={isOpen() ? undefined : hiddenTextOf(description(), isCut())}
					opens={opens()}
					isOpen={isOpen()}
					ref={properties.ref}
					onPress={() => properties.onChoose(isOpen() ? "closed" : "whole")}
					onReach={properties.onReach}
				>
					<StepWords description={description()} isOngoing={isNow()} onCutChange={(cut) => isCut.set(cut)} />
					<StepOutcome step={properties.step} waitsForPerson={properties.waitsForPerson} />
					<View class={classes().room()} />
					<If when={properties.count > 0}>
						<Text class={classes().count()}>{countSteps(properties.count)}</Text>
					</If>
				</OpeningLine>
			</If>
			<If when={isOpen()}>
				<View class={classes().details()}>
					<StepDetails
						step={properties.step}
						title={wholeTitle()}
						folder={properties.folder}
						onReach={properties.onReach}
					/>
				</View>
			</If>
		</View>
	);
}
