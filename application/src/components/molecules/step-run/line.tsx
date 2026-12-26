import type { Step } from "../../../sessions/transcript";
import type { RunState } from "./state";
import type { ViewRef } from "nsh";

import { SingleLine } from "@jade/components/single-line";
import { listIcon } from "@jade/icons";
import { computed, signal, Text, View } from "nsh";
import { t } from "nsh/i18n";

import { formatCount } from "../../../sessions/format";
import { hasFailed, isOngoing, statusOf } from "../../../sessions/step-rows";
import { isTextLarge } from "../../text-size";
import { OpeningLine } from "../opening-line";
import { countLines } from "../step-details/lines";
import { hasDetails } from "../step-details/output";
import { CommandParts } from "../step/command-parts";
import { countSteps, hiddenTextOf, iconOf, nameStep, stateOf, wholeTitleOf } from "../step/look";
import { StepOutcome } from "../step/outcome";
import { stepRunClasses } from "./classes";
import { RunMark } from "./mark";
import { ShownStep } from "./shown-step";
import { countFailures, describeNow, programsOf, summarizeRun } from "./summary";

/** With more kinds of steps than this, what the run did takes the whole line, and the programs have no place in it. */
const MOST_KINDS = 3;

type RunLineProperties = {
	run: RunState;
	onPress: () => void;

	/** The focus came to the line. */
	onReach: (line: ViewRef) => void;

	/** Tells whether the line cuts what it says. */
	onCutChange: (isCut: boolean) => void;
};

/**
 * The line of a run. It shows the step of this moment while the agent works, and what the run did when it is over or open. A
 * failure and a permission that waits show in each of them.
 */
export function RunLine(properties: RunLineProperties) {
	const isCut = signal(false);

	// The state is the same object for as long as the run is there.
	const { rows, moment, isOpen, single, now, isWritten, describe } = properties.run;

	const nameSteps = (steps: readonly Step[]) => steps.map((step) => nameStep(describe(step))).join(", ");

	/** The step on the line. In an open run it has a line of its own. */
	const shown = computed(() => (isOpen() ? single() : now()));

	const summary = computed(() => summarizeRun(rows()));
	const failures = computed(() => rows().flatMap(({ step }) => (hasFailed(step) ? [step] : [])));
	const failedName = computed(() => nameSteps(failures().slice(0, 1)));

	const lines = computed(() =>
		countLines(rows().flatMap(({ step }) => (step.kind === "thinking" || hasFailed(step) ? [] : step.changes))),
	);

	/** What the line says about the run, when it does not show one step. */
	const text = computed(() => {
		if (moment() === "over") return summary().text;

		const done = isOpen() && summary().kinds > 0 ? summary().text : undefined;

		if (moment() === "asking") return done;

		const step = now();
		const doing = step ? describeNow(step) : t("stepRun.between");

		return done ? t("stepRun.soFar", { done, now: doing }) : doing;
	});

	/** What the turn waits for, if it does. */
	const waitsFor = computed(() => {
		if (moment() !== "asking") return undefined;

		return rows().some(({ step }) => statusOf(step) === "pending")
			? t("stepRun.asksPermission")
			: t("stepRun.asksAnswer");
	});

	const label = computed(() => {
		const alone = single();

		const said = alone
			? [nameSteps([alone]), stateOf(alone, false), waitsFor()]
			: [
					summary().text,
					moment() === "over" ? undefined : nameSteps([now()].filter((step) => step !== undefined)),
					waitsFor(),
					failures().length > 0 ? `${countFailures(failures().length)}: ${failedName()}` : undefined,
				];

		return said.filter(Boolean).join(", ");
	});

	const hint = () => {
		const step = shown();

		// What is open under the line has it whole.
		if (step) return isOpen() ? undefined : hiddenTextOf(describe(step), isCut());

		return isCut() ? label() : undefined;
	};

	const opens = computed(() => {
		const alone = single();

		return !alone || hasDetails(alone) || wholeTitleOf(alone, describe(alone), isCut()) !== undefined;
	});

	const setCut = (cut: boolean) => {
		isCut.set(cut);
		properties.onCutChange(cut);
	};

	const classes = () => stepRunClasses({ isLarge: isTextLarge() });

	/** With large text the line has room for what the turn waits for alone. The card under it says for which step. */
	const besideWait = () => waitsFor() === undefined || !isTextLarge();

	return (
		<OpeningLine
			testID="runLine"
			label={label()}
			hint={hint()}
			opens={opens()}
			isOpen={isOpen()}
			onPress={() => properties.onPress()}
			onReach={properties.onReach}
		>
			<RunMark moment={moment()} glyph={iconOfRun(single())} />
			<If when={waitsFor()}>{(asked) => <Text class={classes().asks()}>{asked()}</Text>}</If>
			<Each of={[besideWait() ? shown() : undefined].filter((step) => step !== undefined)} key={(step) => step.key}>
				{(step) => (
					<ShownStep
						description={describe(step())}
						isOngoing={moment() === "working" && (isOngoing(step()) || isWritten(step()))}
						hasIcon={moment() === "over"}
						onCutChange={setCut}
					/>
				)}
			</Each>
			<If when={shown() === undefined}>
				<If when={text()}>{(said) => <SingleLine text={said()} class={classes().summary()} onCutChange={setCut} />}</If>
				<If when={moment() === "over" && summary().kinds <= MOST_KINDS}>
					<CommandParts parts={programsOf(rows())} />
				</If>
				<If when={lines()?.added}>{(count) => <Text class={classes().added()}>{`+${formatCount(count())}`}</Text>}</If>
				<If when={lines()?.removed}>
					{(count) => <Text class={classes().removed()}>{`−${formatCount(count())}`}</Text>}
				</If>
			</If>
			<If when={moment() === "asking" ? undefined : single()}>
				{(step) => <StepOutcome step={step()} waitsForPerson={false} />}
			</If>
			<If when={!single() && failures().length > 0}>
				<View testID="failure" class={classes().failure()}>
					<Text class={classes().failed()}>{countFailures(failures().length)}</Text>
					<If when={!isOpen()}>
						<Text class={classes().failedStep()}>{failedName()}</Text>
					</If>
				</View>
			</If>
			<View class={classes().room()} />
			<If when={moment() !== "over" && !single()}>
				<Text class={classes().count()}>{countSteps(rows().length)}</Text>
			</If>
		</OpeningLine>
	);
}

/** One step has its own icon, and several have that of a list. */
function iconOfRun(single: Step | undefined) {
	return single ? iconOf(single) : listIcon;
}
