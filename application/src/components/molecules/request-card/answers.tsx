import type { Glyph } from "@jade/icons";
import type { PermissionOption } from "jade-client";
import type { Accessor } from "nsh";

import { Button } from "@jade/components/button";
import { ScrollRegion } from "@jade/components/scroll-region";
import { banIcon, checkCheckIcon, checkIcon, circleQuestionMarkIcon, xIcon } from "@jade/icons";
import { computed, platform, signal, View } from "nsh";
import { t } from "nsh/i18n";

import { isBlank, showHidden } from "../../../hidden-characters";
import { isOneOf } from "../../../host/known";
import { requestCardClasses } from "./classes";

const REJECTING_KINDS = ["rejectOnce", "rejectAlways"] as const;

/** What an answer does. The agent writes its name, which can say something else. */
const ICONS = {
	allowOnce: checkIcon,
	allowAlways: checkCheckIcon,
	rejectOnce: xIcon,
	rejectAlways: banIcon,
	other: circleQuestionMarkIcon,
} as const satisfies Record<string, Glyph>;

const KINDS = ["allowOnce", "allowAlways", ...REJECTING_KINDS] as const;

type PermissionAnswersProperties = {
	/** What the person answers, for screen readers. */
	label: string;

	options: readonly PermissionOption[];

	/** The height of the answers, in points. Those that do not fit scroll. */
	height: number;

	/** Whether what the person allows is in sight. Without that, only the answers that refuse take a press. */
	canAllow: boolean;

	/** Tells how high all of the answers are. */
	onContentHeight: (height: number) => void;

	onAnswer: (option: PermissionOption) => void;
};

/** The least height of the answers, in points: a row of them, and where the next one starts. */
export const LEAST_ANSWERS = platform.desktop ? 44 : 60;

/** What the classes add around the answers for the ring of each, in points. The region reaches as far over its place. */
const RINGS = 8;

/** Whether an answer refuses for certain. One that a later version of the host brought can allow. */
export function rejects({ kind }: PermissionOption): boolean {
	return isOneOf(REJECTING_KINDS, kind);
}

/**
 * The answers to a permission, with a mark for what each does. The one that refuses stands beside the others, which can be
 * many and long, so that it is in reach however far they scroll.
 *
 * On a phone the one that allows once and the one that refuses share the first row, and each of the others has a row under
 * it. A finger that slips off "Allow" then does not allow for good.
 */
export function PermissionAnswers(properties: PermissionAnswersProperties) {
	const classes = () => requestCardClasses();
	const heights = { others: signal(0), rejection: signal(0) };

	const rejection = computed(
		() => properties.options.find(({ kind }) => kind === "rejectOnce") ?? properties.options.find(rejects),
	);

	const names = computed(() => describeNames(properties.options));
	const others = computed(() => properties.options.filter((option) => option !== rejection()));

	const measure = (part: keyof typeof heights) => (height: number) => {
		heights[part].set(height);
		properties.onContentHeight(Math.max(heights.others(), heights.rejection()) - RINGS);
	};

	const button = (option: Accessor<PermissionOption>, place?: string) => (
		<Button
			label={names().get(option()) ?? ""}
			icon={ICONS[knownKind(option())]}
			hint={t(`request.kinds.${knownKind(option())}`)}
			variant={option().kind === "allowOnce" ? "primary" : "secondary"}
			disabled={!properties.canAllow && !rejects(option())}
			class={place}
			onPress={() => properties.onAnswer(option())}
		/>
	);

	const once = computed(() => properties.options.find(({ kind }) => kind === "allowOnce"));
	const pair = computed(() => [once(), rejection()].filter((option) => option !== undefined));
	const rest = computed(() => others().filter((option) => option !== once()));

	const drawRows = () => (
		<ScrollRegion
			label={properties.label}
			testID="requestAnswers"
			class={classes().answersRegion()}
			contentClass={classes().answerRows()}
			style={{ maxHeight: properties.height + RINGS }}
			onContentHeight={(height) => properties.onContentHeight(height - RINGS)}
		>
			<If when={pair().length > 0}>
				<View class={classes().answerPair()}>
					<Each of={pair()} key={({ identifier }, index) => `${index}/${identifier}`}>
						{(option) => button(option, classes().pairedAnswer())}
					</Each>
				</View>
			</If>
			<Each of={rest()} key={({ identifier }, index) => `${index}/${identifier}`}>
				{(option) => button(option)}
			</Each>
		</ScrollRegion>
	);

	const group = (part: keyof typeof heights, options: () => readonly PermissionOption[]) => (
		<ScrollRegion
			label={properties.label}
			testID={part === "others" ? "requestAnswers" : "requestRejection"}
			class={part === "others" ? classes().answersRegion() : classes().rejectionRegion()}
			contentClass={classes().answers()}
			style={{ maxHeight: properties.height + RINGS }}
			onContentHeight={measure(part)}
		>
			<Each of={options()} key={({ identifier }, index) => `${index}/${identifier}`}>
				{(option) => button(option)}
			</Each>
		</ScrollRegion>
	);

	if (!platform.desktop) return drawRows();

	return (
		<View class={classes().answersLine()}>
			<If when={others().length > 0}>{group("others", others)}</If>
			<If when={rejection()}>{(option) => group("rejection", () => [option()])}</If>
		</View>
	);
}

function knownKind({ kind }: PermissionOption): keyof typeof ICONS {
	return isOneOf(KINDS, kind) ? kind : "other";
}

/** The name of each answer, with what it does when another one has the same name or when it has none. */
function describeNames(options: readonly PermissionOption[]): ReadonlyMap<PermissionOption, string> {
	const shown = options.map((option) => ({ option, name: showHidden(option.name).trim() }));
	const counts = new Map<string, number>();

	for (const { name } of shown) counts.set(name.toLowerCase(), (counts.get(name.toLowerCase()) ?? 0) + 1);

	return new Map(
		shown.map(({ option, name }) => {
			const kind = t(`request.kinds.${knownKind(option)}`);

			if (isBlank(name)) return [option, kind];

			return [option, (counts.get(name.toLowerCase()) ?? 0) > 1 ? t("request.sameName", { name, kind }) : name];
		}),
	);
}
