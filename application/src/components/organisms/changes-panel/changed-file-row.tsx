import type { Stops } from "../../stops";
import type { ChangedFile } from "jade-client";
import type { JSX } from "nsh";

import { SingleLine } from "@jade/components/single-line";
import { Tooltip } from "@jade/components/tooltip";
import { signal, Text, View } from "nsh";
import { Button } from "nsh/base";

import { LineCounts } from "../../atoms/line-counts";
import { OpeningArrow } from "../../atoms/opening-arrow";
import { changedFileClasses } from "./classes";
import { describeFile, noteOf, splitPath } from "./describe";

type ChangedFileRowProperties = {
	file: ChangedFile;
	isOther: boolean;
	isOpen: boolean;

	/** What names it among the stops of the panel. */
	stop: string;
	stops: Stops;

	onOpenChange: (isOpen: boolean) => void;

	/** Its change, under the row while it is open. */
	children: JSX.Element;
};

/** A file that changed, on a line that opens to its change in its place. */
export function ChangedFileRow(properties: ChangedFileRowProperties) {
	const { stop, stops } = properties;
	const classes = () => changedFileClasses({ isOther: properties.isOther });
	const isNameCut = signal(false);
	const isFolderCut = signal(false);
	const path = () => splitPath(properties.file.path);

	// Over an open file it would cover the change.
	const tooltip = (
		<Tooltip
			label={properties.file.path}
			disabled={properties.isOpen || (!isNameCut() && !isFolderCut())}
			class={classes().whole()}
		/>
	);

	return (
		<View class={classes().base()}>
			<Button
				ref={(element) => stops.keep(stop, element)}
				testID="changedFile"
				focusable={stops.isCurrent(stop)}
				expanded={properties.isOpen}
				accessibilityLabel={describeFile(properties.file)}
				tooltip={tooltip}
				class={classes().row()}
				onFocusIn={stops.enter}
				onFocusOut={() => void stops.leave()}
				onPress={() => properties.onOpenChange(!properties.isOpen)}
			>
				<SingleLine text={path().name} class={classes().name()} onCutChange={(isCut) => isNameCut.set(isCut)} />
				<If when={path().folder} else={<View class={classes().space()} />}>
					{(folder) => (
						<SingleLine
							text={folder()}
							cutsStart
							class={classes().folder()}
							onCutChange={(isCut) => isFolderCut.set(isCut)}
						/>
					)}
				</If>
				<If when={noteOf(properties.file)}>{(note) => <Text class={classes().note()}>{note()}</Text>}</If>
				<LineCounts added={properties.file.linesAdded} removed={properties.file.linesRemoved} />
				<OpeningArrow isOpen={properties.isOpen} />
			</Button>
			<If when={properties.isOpen}>{properties.children}</If>
		</View>
	);
}
