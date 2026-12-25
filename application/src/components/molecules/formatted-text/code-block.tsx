import type { ViewRef } from "nsh";
import type { TextViewCodeBlock } from "nsh/base";

import { IconButton } from "@jade/components/icon-button";
import { ScrollRegion } from "@jade/components/scroll-region";
import { checkIcon, copyIcon } from "@jade/icons";
import { announce, cleanup, Clipboard, signal, View } from "nsh";
import { TextView } from "nsh/base";
import { t } from "nsh/i18n";

import { codeBlockClasses } from "./classes";

/** How long the button says that the code was copied. */
const COPIED_MILLISECONDS = 1500;

type CodeBlockProperties = {
	code: TextViewCodeBlock;

	/** The look of the text, as classes. */
	class?: string;

	/** Goes on in another line where a line is longer than the block, which then does not scroll. */
	wraps?: boolean;

	/** The keyboard came to the block. */
	onReach?: (block: ViewRef) => void;
};

/**
 * A block of code in a box, with a button that copies all of it. It scrolls sideways when a line is longer than it, unless
 * it `wraps`.
 */
export function CodeBlock(properties: CodeBlockProperties) {
	const isCopied = signal(false);
	const classes = () => codeBlockClasses();
	let block: ViewRef | undefined;
	let timer: ReturnType<typeof setTimeout> | undefined;

	cleanup(() => clearTimeout(timer));

	const copy = async () => {
		if ((await Clipboard.writeText(properties.code.code)) === "failed") return;

		clearTimeout(timer);
		isCopied.set(true);
		announce(t("code.copied"));
		timer = setTimeout(() => isCopied.set(false), COPIED_MILLISECONDS);
	};

	const text = () => (
		<TextView
			document={{ blocks: [{ type: "codeBlock", ...properties.code, wrap: properties.wraps }] }}
			selectable
			class={properties.class}
			classes={{ codeBlock: classes().code() }}
		/>
	);

	return (
		<View
			ref={(element) => (block = element)}
			testID="codeBlock"
			class={classes().base()}
			onFocusIn={() => block && properties.onReach?.(block)}
		>
			<If when={!properties.wraps} else={text()}>
				<ScrollRegion horizontal label={t("code.label")}>
					{text()}
				</ScrollRegion>
			</If>
			<View class={classes().copy()}>
				<IconButton
					icon={isCopied() ? checkIcon : copyIcon}
					label={t(isCopied() ? "code.copied" : "code.copy")}
					tooltipAlign="end"
					onPress={() => void copy()}
				/>
			</View>
		</View>
	);
}
