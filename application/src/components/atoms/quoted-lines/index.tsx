import { computed, Text, View } from "nsh";
import { t } from "nsh/i18n";

import { formatCount } from "../../../sessions/format";
import { quotedLinesClasses } from "./classes";

type QuotedLinesProperties = {
	/** Each after its sign. */
	lines: string;

	/** How many show at most. */
	most: number;
};

/** The lines that a comment is about, as they were when the person wrote it. */
export function QuotedLines(properties: QuotedLinesProperties) {
	const lines = computed(() => withoutIndentation(properties.lines.split("\n")));
	const isCut = () => lines().length > properties.most + 1;
	const shown = () => (isCut() ? lines().slice(0, properties.most) : lines());

	return (
		<View testID="quotedLines" class={quotedLinesClasses().base()}>
			<Each of={shown()}>
				{(line) => <Text class={quotedLinesClasses({ sign: line().sign }).line()}>{line().text || " "}</Text>}
			</Each>
			<If when={isCut()}>
				<Text class={quotedLinesClasses().more()}>
					{t("comments.moreQuoted", { count: formatCount(lines().length - properties.most) })}
				</Text>
			</If>
		</View>
	);
}

const SIGNS = { "+": "added", "-": "removed", " ": "same" } as const;

/** Takes the blanks away that all of the lines begin with, and keeps each sign, which a color alone does not say. */
function withoutIndentation(lines: readonly string[]) {
	const texts = lines.map((line) => line.slice(1).replaceAll("\t", "  "));
	const indentations = texts.flatMap((text) => (text.trim() === "" ? [] : [text.search(/\S/)]));
	const least = indentations.length > 0 ? Math.min(...indentations) : 0;
	const isChanged = lines.some((line) => !line.startsWith(" "));

	return lines.map((line, index) => {
		const sign = line.startsWith("+") || line.startsWith("-") ? (line.charAt(0) as "+" | "-") : " ";

		return { sign: SIGNS[sign], text: (isChanged ? `${sign} ` : "") + texts[index].slice(least) };
	});
}
