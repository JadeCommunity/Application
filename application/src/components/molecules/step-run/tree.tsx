import type { Branch, StepRow } from "../../../sessions/step-rows";
import type { Chosen, Step as StepContent, StepForm } from "../../../sessions/transcript";
import type { Accessor, JSX, ViewRef } from "nsh";

import { computed, createMotion, inputModality, signal, Text, untracked, View } from "nsh";
import { t } from "nsh/i18n";

import { formatCount } from "../../../sessions/format";
import { readBranches, startBefore } from "../../../sessions/step-rows";
import { createReveal } from "../../reveal";
import { OpeningLine } from "../opening-line";
import { Step } from "../step";
import { stepTreeClasses } from "./classes";
import { excerptedThought } from "./excerpt";

/** How far each level goes in, which is the room of a mark, and where the rail stands in that, in points. */
const LEVEL = 22;
const RAIL = 6;

// better-motion: what comes every second or two only fades, in 150 ms at most.
const ARRIVING_MILLISECONDS = 150;

type StepTreeProperties = {
	rows: readonly StepRow[];

	/** The key of the first step that shows. Without one the tree is closed. */
	first?: string;

	/** Whether the line of the run cuts what it says, which is all of a step that is alone. */
	isLineCut: boolean;

	folder?: string;
	isWritten: (step: StepContent) => boolean;
	waitsForPerson: boolean;

	chosen: Chosen;
	onChoose: (key: string, form: StepForm | undefined) => void;
	onOpen: (first: string) => void;
	onReach: (line: ViewRef) => void;

	/** The last lines of a thought. They stand under it, and also show while the tree is closed. */
	excerpt: JSX.Element;
};

/** One place under the line of a run: a step, or the last lines of a thought. */
type Place = { key: string; branch?: Branch; isOnRail: boolean };

/**
 * The steps of a run on a rail, each under what it ran in. The tree comes out from under the line of the run and goes back
 * there. The step that came last is then in sight first, and what stands under the tree moves with it.
 */
export function StepTree(properties: StepTreeProperties) {
	const { height: openPart, isThere } = createReveal(() => properties.first !== undefined, 1);
	const isMoving = computed(() => isThere() && openPart() < 1);

	const height = signal(0);
	const excerptHeight = signal(0);

	/** Where the tree begins. As it closes, that is where it began last. */
	let last = "";
	const first = computed(() => (last = properties.first ?? last));

	const isAlone = computed(() => properties.rows.length === 1);
	const branches = computed(() => (isThere() ? readBranches(properties.rows, first()) : []));
	const hiddenCount = computed(() => (isThere() ? properties.rows.length - branches().length : 0));

	const places = computed(() => {
		const all = branches().map((branch): Place => ({ key: branch.step.key, branch, isOnRail: !isAlone() }));
		const thought = excerptedThought(
			properties.rows.map(({ step }) => step),
			properties.chosen,
		);
		const index = all.findIndex(({ key }) => key === thought?.key);
		const isOnRail = index !== -1 && branches()[index].goesOn[0];

		return all.toSpliced(index === -1 ? all.length : index + 1, 0, { key: "excerpt", isOnRail });
	});

	/** The line that takes the focus as it comes, because that of the earlier steps goes away under the keyboard. */
	let focused: string | undefined;

	const showEarlier = () => {
		const next = startBefore(properties.rows, first());

		if (inputModality() === "keyboard" && next === properties.rows[0].step.key) focused = next;

		properties.onOpen(next);
	};

	const takeLine = (key: string, line: ViewRef) => {
		if (key !== focused) return;

		focused = undefined;
		queueMicrotask(() => line.focus());
	};

	const drawPlace = (place: Accessor<Place>) => {
		const { key } = untracked(place);
		const branch = computed(() => place().branch);

		return (
			<If
				when={branch()}
				else={
					<View onLayout={({ bounds }) => excerptHeight.set(bounds.size.height)}>
						<If when={place().isOnRail}>
							<View class={classes().rail()} style={{ left: RAIL }} />
						</If>
						{properties.excerpt}
					</View>
				}
			>
				{(shown) => {
					// The lines are read again with each piece of a thought, and most steps are the same after it.
					const step = computed(() => shown().step);
					const count = computed(() => shown().count);

					return (
						<TreeRow branch={shown()} isOnRail={place().isOnRail} arrives={isDrawn}>
							<Step
								step={step()}
								count={count()}
								lineOfRun={isAlone() ? { isCut: properties.isLineCut } : undefined}
								folder={properties.folder}
								isWritten={properties.isWritten(step())}
								waitsForPerson={properties.waitsForPerson}
								chosen={properties.chosen.get(key)}
								onChoose={(form) => properties.onChoose(key, form)}
								ref={(line) => takeLine(key, line)}
								onReach={properties.onReach}
							/>
						</TreeRow>
					);
				}}
			</If>
		);
	};

	const classes = () => stepTreeClasses({ isMoving: isMoving() });
	const roomHeight = () => (isMoving() ? excerptHeight() + openPart() * (height() - excerptHeight()) : undefined);

	/** Whether the tree stands open, so that a line that comes now came by itself. */
	const isDrawn = () => untracked(openPart) === 1;

	return (
		<>
			<If when={isThere() && !isAlone()}>
				<View class={classes().start()} />
			</If>
			<View testID="stepTree" class={classes().room()} style={{ height: roomHeight() }}>
				<View class={classes().rows()} onLayout={({ bounds }) => height.set(bounds.size.height)}>
					<If when={hiddenCount() > 0}>
						<View>
							<View class={classes().railAfterElbow()} style={{ left: RAIL }} />
							<View class={classes().elbow()} style={{ left: RAIL }} />
							<View style={{ marginLeft: LEVEL }}>
								<EarlierLine count={hiddenCount()} onPress={showEarlier} onReach={properties.onReach} />
							</View>
						</View>
					</If>
					<Each of={places()} key={({ key }) => key}>
						{drawPlace}
					</Each>
				</View>
			</View>
		</>
	);
}

type TreeRowProperties = {
	branch: Branch;

	/** Whether it hangs on the rail. A step that is alone does not. */
	isOnRail: boolean;

	/** Whether a line that is drawn now came by itself, and not with the tree. */
	arrives: () => boolean;

	children: JSX.Element;
};

/** A step at its level of the tree, with the rails that go past it. */
function TreeRow(properties: TreeRowProperties) {
	const classes = () => stepTreeClasses();
	const depth = computed(() => properties.branch.depth);

	const rails = computed(() => (properties.isOnRail ? properties.branch.goesOn : []), {
		equals: (one, other) => one.length === other.length && one.every((goesOn, level) => goesOn === other[level]),
	});

	const motion = properties.arrives() ? createMotion({ enter: "fadeIn", duration: ARRIVING_MILLISECONDS }) : undefined;

	return (
		<View style={motion?.style}>
			<Each of={rails()} key={(_, level) => level}>
				{(goesOn, level) => (
					<If when={goesOn()}>
						<View
							class={level() === depth() ? classes().railAfterElbow() : classes().rail()}
							style={{ left: level() * LEVEL + RAIL }}
						/>
					</If>
				)}
			</Each>
			<If when={properties.isOnRail}>
				<View class={classes().elbow()} style={{ left: depth() * LEVEL + RAIL }} />
			</If>
			<View style={{ marginLeft: (depth() + 1) * LEVEL }}>{properties.children}</View>
		</View>
	);
}

type EarlierLineProperties = {
	count: number;
	onPress: () => void;
	onReach: (line: ViewRef) => void;
};

/** Stands for the steps before those that show, and brings the last of them in with a press. */
function EarlierLine(properties: EarlierLineProperties) {
	const text = () =>
		properties.count === 1
			? t("stepRun.earlier.one")
			: t("stepRun.earlier.several", { count: formatCount(properties.count) });

	return (
		<OpeningLine
			testID="earlierSteps"
			label={text()}
			opens
			isOpen={false}
			onPress={() => properties.onPress()}
			onReach={properties.onReach}
		>
			<Text class={stepTreeClasses().earlier()}>{text()}</Text>
		</OpeningLine>
	);
}
