import type { SettingsLink as LinkOfPage, Setting, SettingsSection } from "../../../settings/pages";
import type { OpenedChoice } from "../../molecules/form-row";

import { SegmentedList, SegmentedListContent } from "@jade/components/segmented-list";
import { lockIcon, triangleAlertIcon } from "@jade/icons";
import { announce, signal, Text, View } from "nsh";

import { SettingNote } from "../../atoms/setting-note";
import { EmptyState } from "../../molecules/empty-state";
import { FormRow } from "../../molecules/form-row";
import { SettingsLink } from "../../molecules/settings-link";
import { settingsFormClasses } from "./classes";

type SettingsFormProperties = {
	sections: readonly SettingsSection[];

	/** The person opens the page of a link, or the page of a choice with many options. */
	onOpen: (page: string) => void;
	onChoose: (choice: OpenedChoice) => void;
};

type Item = Setting | LinkOfPage;

/** The rows between two footers. */
type Group = { key: string; items: Item[] };

const isLink = (item: Item): item is LinkOfPage => "page" in item;

/** What tells an item from the others of its section. */
const keyOf = (item: Item) => (isLink(item) ? item.page : (item.key ?? item.title()));

/** Whether the sentence of a setting stands under its group. One that only tells something has it in its row. */
const hasFooter = (item: Item): item is Setting =>
	!isLink(item) && item.control !== undefined && item.value === undefined && item.description() !== "";

/** A sentence is about the rows over it, so each setting that has one is a group by itself. */
function groupsOf(items: readonly Item[]): Group[] {
	const groups: Group[] = [];

	for (const item of items) {
		const last = groups.at(-1);

		if (last && !hasFooter(item) && !last.items.some(hasFooter)) {
			last.items.push(item);
			continue;
		}

		groups.push({ key: keyOf(item), items: [item] });
	}

	return groups;
}

/**
 * The content of a page of the settings of a phone, in the form of the settings of iOS: the name of each setting at the left
 * of its row, its value or its control at the right, and what needs a sentence as a footer under its group.
 */
export function SettingsForm(properties: SettingsFormProperties) {
	const classes = () => settingsFormClasses();

	return (
		<View class={classes().base()}>
			<Each of={properties.sections} key="index">
				{(section) => {
					const empty = () => section().empty?.();
					const groups = () => (empty() ? [] : groupsOf(section().settings));

					return (
						<>
							<Each of={groups()} key={(group) => group.key}>
								{(group, index) => (
									<SettingGroup
										heading={index() === 0 ? section().title() : undefined}
										items={group().items}
										footer={index() === groups().length - 1 ? section().description?.() : undefined}
										onOpen={properties.onOpen}
										onChoose={properties.onChoose}
									/>
								)}
							</Each>
							<If when={groups().length === 0}>
								<View class={classes().group()}>
									<Text role="header" accessibilityLevel={2} class={classes().heading()}>
										{section().title()}
									</Text>
									<If
										when={empty()}
										else={
											<Text class={classes().footers({ class: classes().footer() })}>
												{section().description?.() ?? ""}
											</Text>
										}
									>
										{(shown) => <EmptyState {...shown()} place="section" />}
									</If>
								</View>
							</If>
						</>
					);
				}}
			</Each>
		</View>
	);
}

type SettingGroupProperties = Pick<SettingsFormProperties, "onOpen" | "onChoose"> & {
	heading?: string;
	items: readonly Item[];

	/** What holds for the whole section, which its last group has. */
	footer?: string;
};

function SettingGroup(properties: SettingGroupProperties) {
	const classes = () => settingsFormClasses();
	const problems = signal<ReadonlyMap<string, string>>(new Map());

	const report = (item: Setting) => (problem?: string) => {
		const key = keyOf(item);

		if (problem === problems().get(key)) return;

		if (problem !== undefined) announce(problem);

		problems.update((current) => {
			const others = [...current].filter(([other]) => other !== key);

			return new Map(problem === undefined ? others : [...others, [key, problem]]);
		});
	};

	const settings = () => properties.items.filter((item): item is Setting => !isLink(item));
	const wrong = () => settings().flatMap((item) => problems().get(keyOf(item)) ?? item.problem?.() ?? []);
	const notes = () => settings().flatMap((item) => item.note?.() ?? []);

	const sentences = () => [
		...settings().flatMap((item) => (hasFooter(item) ? item.description() : [])),
		...(properties.footer ? [properties.footer] : []),
	];

	// A group with a list or with pictures has only that setting, which stays what it is.
	const [first] = properties.items;
	const only = first && !isLink(first) ? first : undefined;
	const { control: Control } = only ?? {};

	const content = () => {
		if (only && Control && only.isList) return <Control label={only.title()} onProblem={report(only)} />;

		if (only && Control && only.isPicture)
			return (
				<SegmentedList>
					<SegmentedListContent class={classes().pictures()}>
						<Control label={only.title()} onProblem={report(only)} />
					</SegmentedListContent>
				</SegmentedList>
			);

		return (
			<SegmentedList>
				<Each of={properties.items} key={keyOf}>
					{(item) => {
						const current = item();

						return isLink(current) ? (
							<SettingsLink link={item() as LinkOfPage} onPress={() => properties.onOpen(current.page)} />
						) : (
							<FormRow setting={item() as Setting} onProblem={report(current)} onChoose={properties.onChoose} />
						);
					}}
				</Each>
			</SegmentedList>
		);
	};

	const list = content();

	return (
		<View class={classes().group()}>
			<If when={only?.isList ? only.title() : properties.heading}>
				{(heading) => (
					<Text role="header" accessibilityLevel={2} class={classes().heading()}>
						{heading()}
					</Text>
				)}
			</If>
			{list}
			<If when={wrong().length + notes().length + sentences().length > 0}>
				<View class={classes().footers()}>
					<Each of={wrong()} key="index">
						{(text) => <SettingNote attention icon={triangleAlertIcon} text={text()} />}
					</Each>
					<Each of={notes()} key="index">
						{(text) => <SettingNote icon={lockIcon} text={text()} />}
					</Each>
					<Each of={sentences()} key="index">
						{(text) => <Text class={classes().footer()}>{text()}</Text>}
					</Each>
				</View>
			</If>
		</View>
	);
}
