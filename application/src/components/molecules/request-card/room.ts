import type { Bounds } from "nsh";

import { platform } from "nsh";

import { growing, growingShort, isTextLarge } from "../../text-size";

/** The space that the classes put between two parts of the card, and of its body, in points. */
export const SPACE = 12;

/** The padding of the card over and under its parts, in points. */
const PADDING = 30;

/** A line of the title, in points. */
const titleLine = () => Math.ceil(growing(platform.desktop ? 20 : 22));

/** The most lines of a title, those of one that is cut, and those that a draft gives way to. */
const TITLE_LINES = { most: 5, cut: 3, wanted: 2 };

/** With large text one line of a cut title takes as much as several, and all of it is in the body. */
const cutLines = () => (isTextLarge() ? 1 : TITLE_LINES.cut);

/** The line that says that more is below, with what its place takes from the space over it. */
const more = () => 4 + growingShort(16);

/** How much shows at least of a command and of what goes with it, in points: three lines and the start of the next. */
const SEEN = 84;

/** The most of a card that its answers take while something over them is out of sight. */
const ANSWERS_SHARE = 0.5;

/** What the heights of a layout can be off by, in points. */
const ROUNDING = 0.5;

/** The heights of what a card holds, in points. Those that the layout did not measure yet are 0. */
export type CardParts = {
	/** That another client answered the request before. */
	note: number;

	/** All of the title. When it is cut, all of it is in the body too. */
	title: number;

	/** The body without that, and the end of what of it has to show at once. */
	body: number;
	seen: number;

	/** What is under the body, and the least of the answers to a permission, which scroll. */
	foot: number;
	leastAnswers: number;

	/** The person allows something here. The answers scroll then, and a line says when more is below. */
	isPermission: boolean;
};

/** How a card divides its room. */
export type CardRoom = {
	/** The most lines of the title, and whether it has more. */
	titleLines: number;
	isTitleCut: boolean;

	body: number;
	foot: number;

	/** The body goes on under what shows of it. */
	goesOn: boolean;

	/** What has to show of the body has its room. */
	fits: boolean;

	/** The least height with which it has. It is the same in every room, because the room follows it. */
	need: number;
};

/**
 * What a card shows in a view of `height` points that scrolls all of it: everything, with the answers right under what they
 * allow. An agent writes the names of the answers too. They scroll before they take so much of the view that the end of what
 * they allow is out of sight beside them (T-0202).
 */
export function takeWhole(height: number, { body, foot, leastAnswers, isPermission }: CardParts): CardRoom {
	return {
		titleLines: Infinity,
		isTitleCut: false,
		body,
		foot: isPermission ? Math.min(foot, Math.max(leastAnswers, ANSWERS_SHARE * height)) : foot,
		goesOn: false,
		fits: true,
		need: 0,
	};
}

/**
 * The end of what has to show at once: the first lines of the command, and after a short one those of the first part that
 * goes with it. Each is where the layout placed it, if it did.
 */
export function endOfSeen(command: Bounds | undefined, part: Bounds | undefined): number {
	if (command === undefined) return SEEN;

	const { origin, size } = command.size.height <= SEEN && part !== undefined ? part : command;

	// The fade at the edge of what goes on is not over something that shows whole.
	return origin.y + Math.min(size.height + SPACE, SEEN);
}

/**
 * Divides the `room` of a card. What the person allows comes first: the title is cut and the answers scroll before the body
 * gets less than has to show. An agent writes all of it, so nothing that it sends may take that room (T-0202).
 */
export function divideRoom(
	room: number,
	{ note, title, body, seen, foot, leastAnswers, isPermission }: CardParts,
): CardRoom {
	const line = titleLine();
	const cut = cutLines();
	const goesOnLine = isPermission ? more() : 0;
	const leastFoot = isPermission ? Math.min(foot, leastAnswers) : foot;
	const withTitle = body === 0 ? title : body + SPACE + title;

	/** What the card takes beside the title, the body and its foot when the body is that high. */
	const around = (height: number) => {
		const parts = [note, title, height, foot].filter((part) => part > 0).length;

		return PADDING + note + Math.max(0, parts - 1) * SPACE;
	};

	const leastOf = (height: number) => Math.min(height, seen + goesOnLine);
	const linesOver = (height: number) =>
		Math.max(1, Math.floor((room - around(height) - leastOf(height) - leastFoot) / line));

	const needOfWhole = title > TITLE_LINES.most * line ? Infinity : around(body) + title + body + leastFoot;
	const needOfCut =
		around(withTitle) + leastOf(withTitle) + leastFoot + Math.min(title, Math.min(cut, TITLE_LINES.wanted) * line);

	let titleLines = TITLE_LINES.most;
	let height = body;

	if (needOfWhole > room + ROUNDING) {
		// Over what the person allows a title is cut sooner, so that more of that shows.
		titleLines = Math.min(isPermission ? cut : TITLE_LINES.most, linesOver(body));

		if (title > titleLines * line) {
			height = withTitle;
			titleLines = Math.min(cut, linesOver(withTitle));
		}
	}

	const left = room - around(height) - Math.min(title, titleLines * line);
	const least = leastOf(height);
	const mostFoot = Math.max(left - height, Math.min(left - least, ANSWERS_SHARE * room));
	const footHeight = Math.max(leastFoot, Math.min(foot, mostFoot));

	const bodyRoom = left - footHeight;
	const goesOn = height > bodyRoom + ROUNDING;

	return {
		titleLines,
		isTitleCut: title > titleLines * line,
		body: goesOn ? bodyRoom - goesOnLine : bodyRoom,
		foot: footHeight,
		goesOn,
		fits: left - leastFoot >= least - ROUNDING,
		need: Math.min(needOfWhole, needOfCut),
	};
}
