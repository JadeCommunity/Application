import type { Glyph } from "@jade/icons";
import type { PermissionOption } from "jade-client";

import { Button } from "@jade/components/button";
import { ScrollRegion } from "@jade/components/scroll-region";
import { banIcon, checkCheckIcon, checkIcon, circleQuestionMarkIcon, xIcon } from "@jade/icons";
import { computed, signal, View } from "nsh";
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

/** What the classes add around the answers for the ring of each, in points. The region reaches as far over its place. */
const RINGS = 8;

/** Whether an answer refuses for certain. One that a later version of the host brought can allow. */
export function rejects({ kind }: PermissionOption): boolean {
	return isOneOf(REJECTING_KINDS, kind);
}

/**
 * The answers to a permission, with a mark for what each does. The one that refuses stands beside the others, which can be
 * many and long, so that it is in reach however far they scroll.
 */
export function PermissionAnswers(properties: PermissionAnswersProperties) {
	const classes = () => requestCardClasses();
	const heights = { others: signal(0), rejection: signal(0) };

	const rejection = computed(
		() => properties.options.find(({ kind }) => kind === "rejectOnce") ?? properties.options.find(rejects),
	);

	const others = computed(() => properties.options.filter((option) => option !== rejection()));

	const measure = (part: keyof typeof heights) => (height: number) => {
		heights[part].set(height);
		properties.onContentHeight(Math.max(heights.others(), heights.rejection()) - RINGS);
	};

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
				{(option) => (
					<Button
						label={describeName(option(), properties.options)}
						icon={ICONS[knownKind(option())]}
						hint={t(`request.kinds.${knownKind(option())}`)}
						variant={option().kind === "allowOnce" ? "primary" : "secondary"}
						disabled={!properties.canAllow && !rejects(option())}
						onPress={() => properties.onAnswer(option())}
					/>
				)}
			</Each>
		</ScrollRegion>
	);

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

/** The name of an answer, with what it does when another one has the same name or when it has none. */
function describeName(option: PermissionOption, options: readonly PermissionOption[]): string {
	const name = showHidden(option.name).trim();
	const kind = t(`request.kinds.${knownKind(option)}`);

	if (isBlank(name)) return kind;

	const isShared = options.some((other) => other !== option && isAlike(other.name, option.name));

	return isShared ? t("request.sameName", { name, kind }) : name;
}

function isAlike(name: string, other: string): boolean {
	return showHidden(name).trim().toLowerCase() === showHidden(other).trim().toLowerCase();
}
