import type { LineComments } from "../../../changes/comments";
import type { ChangesSource } from "../../../changes/source";
import type { SessionViewProperties } from "../../../views/registry";
import type { ChangedFile, ChangedFiles, ChangedRepository, ChangesParameters, Comparison } from "jade-client";
import type { Accessor, ScrollRef } from "nsh";
import type { MenuButtonItem } from "nsh/base";

import { Icon } from "@jade/components/icon";
import { IconButton } from "@jade/components/icon-button";
import { SegmentedList, SegmentedListItem } from "@jade/components/segmented-list";
import { SingleLine } from "@jade/components/single-line";
import {
	checkIcon,
	chevronRightIcon,
	chevronsUpDownIcon,
	fileDiffIcon,
	gitBranchIcon,
	rotateCwIcon,
	triangleAlertIcon,
} from "@jade/icons";
import { computed, effect, platform, safeAreaInsets, Scroll, signal, Text, untracked, View } from "nsh";
import { Button as BaseButton, Menu, MenuItem } from "nsh/base";
import { currentWindow } from "nsh/desktop";
import { t } from "nsh/i18n";

import { createFileReader } from "../../../changes/file-reader";
import { formatCount } from "../../../sessions/format";
import { ViewPagesContext } from "../../../views/pages";
import { CommentCount } from "../../atoms/comment-count";
import { LineCounts } from "../../atoms/line-counts";
import { OpeningArrow } from "../../atoms/opening-arrow";
import { EmptyState } from "../../molecules/empty-state";
import { FileChange } from "../../molecules/file-change";
import { LineComment } from "../../molecules/line-comment";
import { PickerButton } from "../../molecules/picker-button";
import { createSoftEdges, HAS_SOFT_EDGES } from "../../soft-edges";
import { createStops } from "../../stops";
import { ChangedFileRow } from "./changed-file-row";
import { changesPanelClasses } from "./classes";
import { describeComparison, describeFile, describeFolder, describeLines, noteOf, splitPath } from "./describe";

const COMPARISONS = ["mainBranch", "uncommitted"] as const;

/** How many files of a group show at first, and how many more with each press. */
const FILES_AT_ONCE = 200;

/** The panel is too narrow for the numbers of the lines before and after when it has less than this, in points. */
const NARROW = 400;

/** The row of a file and a part of the next one, which stay in sight around a long change, in points. */
const AROUND_CHANGE = 32 + 24;

/** The least height of a long change, in points. */
const LEAST_CHANGE = 160;

type ChangesPanelProperties = SessionViewProperties & {
	/** The plugin that says what changed. */
	plugin: string;
	source: ChangesSource;

	/** What the person says of lines, for the next message. */
	comments: LineComments;
};

/** A group of files in a folder: those of the session, or the others. */
type Group = { key: string; repository: ChangedRepository; files: ChangedFiles; isOther: boolean };

/** What a session changed on the disk, in each repository, beside its conversation (D-0175). */
export function ChangesPanel(properties: ChangesPanelProperties) {
	const { plugin, source, comments } = properties;
	const { identifier: session } = properties.session;
	const openPage = ViewPagesContext();
	const isTouch = !platform.desktop;
	const edges = createSoftEdges();
	const insets = safeAreaInsets();
	const reader = createFileReader();
	let list: ScrollRef | undefined;

	const comparison = signal<Comparison>("mainBranch");
	const parameters = computed((): ChangesParameters => ({ plugin, session, comparison: comparison() }));
	const told = source.follow(() => (properties.isShown ? parameters() : undefined));
	const changes = computed(() => told(comparison()));

	/** A repository without a change says nothing (T-0244). */
	const repositories = computed(() =>
		(changes().repositories ?? []).filter(({ edited, others }) => edited.count + (others?.count ?? 0) > 0),
	);
	const total = computed(() => ({
		count: sum(repositories(), ({ edited }) => edited.count),
		added: sum(repositories(), ({ edited }) => edited.linesAdded),
		removed: sum(repositories(), ({ edited }) => edited.linesRemoved),
	}));

	const width = signal(0);
	const height = signal(0);
	const isNarrow = computed(() => width() < NARROW);
	const isListed = signal(false);

	/** The files that show their change, those of the groups that are folded at first, and how many files a group shows. */
	const openFiles = signal<ReadonlyMap<string, () => void>>(new Map());
	const openGroups = signal<ReadonlySet<string>>(new Set());
	const lengths = signal<ReadonlyMap<string, number>>(new Map());

	const groupsOf = (repository: ChangedRepository): Group[] => [
		{ key: `edited ${repository.folder}`, repository, files: repository.edited, isOther: false },
		...(repository.others
			? [{ key: `others ${repository.folder}`, repository, files: repository.others, isOther: true }]
			: []),
	];

	const isUnfolded = ({ key, isOther }: Group) => !isOther || openGroups().has(key);
	const shownFiles = ({ key, files }: Group) => files.files.slice(0, lengths().get(key) ?? FILES_AT_ONCE);
	const isCut = ({ key, files }: Group) => files.files.length > (lengths().get(key) ?? FILES_AT_ONCE);
	const fileKey = ({ repository }: Group, file: ChangedFile) => `${comparison()} ${repository.folder} ${file.path}`;

	/** Reads the change of a file. */
	const readFile = (group: Group, file: ChangedFile) => {
		const key = fileKey(group, file);
		const asked = { ...parameters(), repository: group.repository.folder, path: file.path, oldPath: file.oldPath };

		reader.read(key, () => source.readFile(asked));
	};

	const readOpenFiles = () => {
		for (const read of untracked(openFiles).values()) read();
	};

	/** Shows that something happens after a press. The host says nothing when all is as it was. */
	const isLooking = signal(false);

	const lookAgain = () => {
		void source.refresh(untracked(parameters));

		// A change that leaves the numbers as they are brings no new list.
		readOpenFiles();
	};

	const lookAgainNow = () => {
		isLooking.set(true);
		setTimeout(() => isLooking.set(false), 800);
		lookAgain();
	};

	// A new list says that something changed on the disk, and so does a turn that ended.
	let isFirst = true;
	const isWorking = computed(() => properties.session.state === "working");

	effect(() => {
		changes();
		isWorking();

		if (!isFirst) untracked(readOpenFiles);

		isFirst = false;
	});

	if (platform.desktop) {
		const window = currentWindow();
		const isFocused = computed(() => window.state()?.focused === true);
		let wasFocused = untracked(isFocused);

		// The person may have changed files in their editor meanwhile.
		effect(() => {
			const comesBack = isFocused() && !wasFocused;

			wasFocused = isFocused();

			if (comesBack && untracked(() => properties.isShown)) untracked(lookAgain);
		});
	}

	const setOpen = (group: Group, file: ChangedFile, isOpen: boolean) => {
		const key = fileKey(group, file);
		const read = () => readFile(group, file);

		openFiles.update((held) => {
			const next = new Map(held);

			next.delete(key);

			return isOpen ? next.set(key, read) : next;
		});

		if (isOpen) return read();

		reader.forget(key);
	};

	const toggleGroup = ({ key }: Group) =>
		openGroups.update((held) =>
			held.has(key) ? new Set([...held].filter((other) => other !== key)) : new Set([...held, key]),
		);

	const showMore = ({ key }: Group) =>
		lengths.update((held) => new Map(held).set(key, (held.get(key) ?? FILES_AT_ONCE) + FILES_AT_ONCE));

	const pathOf = ({ repository }: Group, file: ChangedFile) => `${repository.folder}/${file.path}`;
	const countOf = (group: Group, file: ChangedFile) =>
		comments.of(session).filter((comment) => comment.file === pathOf(group, file)).length;

	/** Every file of the list, by its path. */
	const listed = computed(
		() =>
			new Map(
				repositories()
					.flatMap(groupsOf)
					.flatMap((group) => group.files.files.map((file) => [pathOf(group, file), { group, file }] as const)),
			),
	);

	/** The comments on files that have no change any more. A list that is cut or not the newest cannot say so. */
	const lost = computed(() => {
		const { repositories: all, status, problem: words } = changes();
		const isWhole = repositories()
			.flatMap(groupsOf)
			.every(({ files: { files, count } }) => files.length >= count);

		return all && isWhole && status === "ready" && words === undefined
			? comments
					.of(session)
					.filter(({ file, comparison: compared }) => compared === comparison() && !listed().has(file))
			: [];
	});

	effect(() => {
		for (const { identifier } of lost())
			untracked(() => comments.follow(session, identifier, { kind: "gone" }, { old: [], new: [], rows: [] }));
	});

	const stopOf = (group: Group, file: ChangedFile) => `file ${group.key} ${file.path}`;
	const lineOf = ({ key }: Group) => `line ${key}`;
	const moreOf = ({ key }: Group) => `more ${key}`;

	/** What the arrows reach, from the top, with what the right arrow opens and the left one closes. */
	const reached = computed(() => {
		const stops = new Map<string, ((isOpen: boolean) => void) | undefined>();

		for (const group of repositories().flatMap(groupsOf)) {
			if (group.isOther) stops.set(lineOf(group), (isOpen) => isOpen !== isUnfolded(group) && toggleGroup(group));

			if (!isUnfolded(group)) continue;

			for (const file of shownFiles(group))
				stops.set(stopOf(group, file), (isOpen) => {
					if (isOpen !== openFiles().has(fileKey(group, file))) setOpen(group, file, isOpen);
				});

			if (isCut(group)) stops.set(moreOf(group), undefined);
		}

		return stops;
	});

	const stops = createStops({
		order: () => [...reached().keys()],
		buttons: [],
		start: () => undefined,
		follow: () => undefined,
		onReach: (stop) => stops.element(stop)?.reveal({ vertical: "nearest", animated: false }),
		onSide: (stop, direction) => reached().get(stop)?.(direction === "right"),
	});

	const classes = () => changesPanelClasses({ touch: isTouch });
	const comparisonName = () => describeComparison(comparison(), changes().repositories ?? []);

	const drawFileChange = (group: Accessor<Group>, file: Accessor<ChangedFile>, room?: Accessor<number>) => (
		<FileChange
			file={file()}
			reading={reader.of(fileKey(group(), file()))}
			room={room?.()}
			isNarrow={isTouch || isNarrow()}
			comments={comments}
			session={session}
			path={pathOf(group(), file())}
			comparison={comparison()}
			onLeave={() => stops.element(stopOf(group(), file()))?.focus()}
			onRetry={() => readFile(group(), file())}
		/>
	);

	const drawRows = (group: Accessor<Group>) => (
		<View class={classes().files()}>
			<Each of={shownFiles(group())} key={(file) => file.path}>
				{(file) => {
					const stop = stopOf(group(), file());

					return (
						<ChangedFileRow
							file={file()}
							isOther={group().isOther}
							isOpen={openFiles().has(fileKey(group(), file()))}
							comments={countOf(group(), file())}
							stop={stop}
							stops={stops}
							onOpenChange={(isOpen) => {
								setOpen(group(), file(), isOpen);

								// A long change scrolls by itself, so it needs all the room that there is.
								if (isOpen && file().linesAdded + file().linesRemoved > FILES_AT_ONCE)
									queueMicrotask(() => stops.element(stop)?.reveal({ vertical: "start", animated: false }));
							}}
						>
							{drawFileChange(group, file, () => Math.max(LEAST_CHANGE, height() - AROUND_CHANGE))}
						</ChangedFileRow>
					);
				}}
			</Each>
		</View>
	);

	/** On a phone a file opens on a page of its own. */
	const openFile = (group: Group, file: ChangedFile) => {
		setOpen(group, file, true);

		openPage?.({
			title: splitPath(file.path).name,
			content: () =>
				drawFileChange(
					() => group,
					() => file,
				),
		});
	};

	let shownFor: string | undefined;

	// The person wants to see a comment that waits in the composer. The change of its file does the rest.
	effect(() => {
		const pointed = comments.pointed();

		if (!pointed) shownFor = undefined;

		if (pointed?.session !== session || !properties.isShown) return;

		const comment = untracked(() => comments.of(session)).find(({ identifier }) => identifier === pointed.identifier);
		const found = comment && listed().get(comment.file);

		if (!found) return;

		untracked(() => {
			const { group, file } = found;
			const place = group.files.files.indexOf(file);

			if (group.isOther) openGroups.update((held) => new Set([...held, group.key]));

			if (place >= FILES_AT_ONCE) lengths.update((held) => new Map(held).set(group.key, place + 1));

			if (isTouch) {
				// The list can come again before the page is there.
				if (shownFor !== pointed.identifier) openFile(group, file);

				shownFor = pointed.identifier;

				return;
			}

			if (!openFiles().has(fileKey(group, file))) setOpen(group, file, true);
		});
	});

	const drawLost = () => (
		<If when={lost().length > 0}>
			<View testID="lostComments" class={classes().lost()}>
				<Text role="header" accessibilityLevel={2} class={classes().repository()}>
					{t("comments.lost")}
				</Text>
				<Each of={lost()} key={(comment) => comment.identifier}>
					{(comment) => (
						<LineComment
							session={session}
							comment={comment()}
							comments={comments}
							quotes
							path={splitPath(comment().file).name}
							onLeave={() => {}}
						/>
					)}
				</Each>
			</View>
		</If>
	);

	const drawItems = (group: Accessor<Group>) => (
		<SegmentedList label={group().repository.name}>
			<Each of={shownFiles(group())} key={(file) => file.path}>
				{(file) => (
					<SegmentedListItem
						testID="changedFile"
						title={splitPath(file().path).name}
						detail={[splitPath(file().path).folder, noteOf(file())].filter(Boolean).join(" · ")}
						label={describeFile(file(), countOf(group(), file()))}
						trailing={
							<View class={classes().end()}>
								<CommentCount count={countOf(group(), file())} />
								<LineCounts added={file().linesAdded} removed={file().linesRemoved} />
								<Icon glyph={chevronRightIcon} class={classes().arrow()} />
							</View>
						}
						onPress={() => openFile(group(), file())}
					/>
				)}
			</Each>
		</SegmentedList>
	);

	const drawGroup = (group: Accessor<Group>) => (
		<>
			<If when={group().isOther && group().files.count > 0}>
				<BaseButton
					ref={(element) => stops.keep(lineOf(group()), element)}
					testID="otherChanges"
					focusable={stops.isCurrent(lineOf(group()))}
					expanded={isUnfolded(group())}
					accessibilityLabel={`${t("changes.others")} ${formatCount(group().files.count)}`}
					class={classes().line()}
					onFocusIn={stops.enter}
					onFocusOut={() => void stops.leave()}
					onPress={() => toggleGroup(group())}
				>
					<Text class={classes().lineText()}>{t("changes.others")}</Text>
					<Text class={classes().lineCount()}>{formatCount(group().files.count)}</Text>
					<OpeningArrow isOpen={isUnfolded(group())} />
				</BaseButton>
			</If>
			<If when={isUnfolded(group()) && group().files.count > 0}>
				{isTouch ? drawItems(group) : drawRows(group)}
				<If when={isCut(group())}>
					<BaseButton
						ref={(element) => stops.keep(moreOf(group()), element)}
						testID="moreFiles"
						focusable={stops.isCurrent(moreOf(group()))}
						class={classes().line()}
						onFocusIn={stops.enter}
						onFocusOut={() => void stops.leave()}
						onPress={() => showMore(group())}
					>
						<Text class={classes().lineText()}>{t("changes.more")}</Text>
					</BaseButton>
				</If>
				<If when={!isCut(group()) && group().files.count > group().files.files.length}>
					<Text class={classes().left()}>
						{t("changes.left", { count: formatCount(group().files.count - group().files.files.length) })}
					</Text>
				</If>
			</If>
		</>
	);

	const drawRepositories = () => (
		<Each of={repositories()} key={(repository) => repository.folder}>
			{(repository) => (
				<View testID="changedRepository">
					<View class={classes().heading()}>
						<Text role="header" accessibilityLevel={2} class={classes().repository()}>
							{repository().name}
						</Text>
						<Icon glyph={gitBranchIcon} size={12} class={classes().branchIcon()} />
						<SingleLine text={describeFolder(repository())} class={classes().branch()} onCutChange={() => {}} />
						<If when={repositories().length > 1}>
							<LineCounts added={repository().edited.linesAdded} removed={repository().edited.linesRemoved} />
						</If>
					</View>
					<Each of={groupsOf(repository())} key={({ key }) => key}>
						{drawGroup}
					</Each>
				</View>
			)}
		</Each>
	);

	/** Why the list is not the newest, over the list of before. */
	const problem = () => (repositories().length > 0 ? problemText() : undefined);

	/** The same without a list of before. */
	const failedText = () => {
		const words = changes().problem;

		return words === undefined ? t("changes.empty.stopped") : t("changes.empty.problem", { reason: words });
	};

	const problemText = () => {
		const { problem: words, status } = changes();

		if (words !== undefined) return t("changes.problem", { reason: words });

		return status === "failed" ? t("changes.stopped") : undefined;
	};

	const drawProblem = () => (
		<If when={problem()}>
			{(words) => (
				<View testID="changesProblem" role={isTouch ? undefined : "status"} class={classes().problem()}>
					<Icon glyph={triangleAlertIcon} size={14} class={classes().problemIcon()} />
					<Text class={classes().problemText()}>{words()}</Text>
				</View>
			)}
		</If>
	);

	/** What there is to say without a list. */
	const empty = () => {
		const { repositories: all, status } = changes();
		const words = problemText();
		const look = {
			name: "lookAgain",
			label: t(words === undefined ? "changes.look" : "changes.retry"),
			symbol: "arrow.clockwise",
			glyph: rotateCwIcon,
		};

		const actions = [{ ...look, run: lookAgainNow }];

		if (words !== undefined)
			return {
				tone: "fault",
				glyph: fileDiffIcon,
				title: t("changes.empty.failed"),
				text: failedText(),
				actions,
			} as const;

		// The plugin answered nothing yet.
		if (!all)
			return {
				tone: status === "failed" ? "fault" : "working",
				glyph: fileDiffIcon,
				title: t("changes.empty.loading"),
			} as const;

		if (all.length === 0)
			return {
				glyph: gitBranchIcon,
				title: t("changes.empty.noRepository"),
				text: t("changes.empty.noRepositoryText"),
			};

		return {
			glyph: fileDiffIcon,
			title: t("changes.empty.nothing"),
			text: t(comparison() === "uncommitted" ? "changes.empty.nothingUncommitted" : "changes.empty.nothingSinceMain"),
			actions,
		};
	};

	const drawContent = () => (
		<If when={repositories().length > 0} else={<EmptyState place="page" {...empty()} />}>
			{isTouch ? drawProblem() : undefined}
			{drawLost()}
			{drawRepositories()}
		</If>
	);

	const countText = () =>
		t(total().count === 1 ? "changes.oneFile" : "changes.files", { count: formatCount(total().count) });

	const comparisonItems = (): MenuButtonItem[] => [
		{
			id: "comparisons",
			label: "",
			inline: true,
			singleSelection: true,
			items: COMPARISONS.map((each) => ({
				id: each,
				label: t(`changes.comparison.${each}.title`),
				checked: each === comparison(),
			})),
		},
	];

	const drawPage = () => (
		<>
			<Scroll
				ref={(element) => {
					list = element;
					edges.keep(element);
				}}
				// Room in the content would have the sign of a refresh behind the title.
				contentInset={{ top: insets().top }}
				refreshing={isLooking()}
				onRefresh={lookAgainNow}
				class={classes().list()}
				contentClass={classes().page()}
				contentStyle={{ minHeight: Math.max(0, height() - insets().top) }}
				onLayout={({ bounds }) => height.set(bounds.size.height)}
			>
				<View>
					<SegmentedList>
						<SegmentedListItem
							testID="comparison"
							title={t("changes.comparison.label")}
							value={comparisonName()}
							trailing={<Icon glyph={chevronsUpDownIcon} class={classes().arrow()} />}
							menu={comparisonItems()}
							onChange={(chosen) => comparison.set(COMPARISONS.find((each) => each === chosen) ?? "mainBranch")}
						/>
					</SegmentedList>
					<If when={repositories().length > 0}>
						{/* VoiceOver pulls a list with three fingers, which few people know, so the action is here too. */}
						<View
							testID="changesTotal"
							accessible
							accessibilityLabel={`${countText()}, ${describeLines(total())}`}
							accessibilityActions={[{ name: "lookAgain", label: t("changes.look") }]}
							onAccessibilityAction={lookAgainNow}
							class={classes().total()}
						>
							<Text class={classes().totalText()}>{countText()}</Text>
							<LineCounts added={total().added} removed={total().removed} />
						</View>
					</If>
				</View>
				{drawContent()}
			</Scroll>
			<If when={HAS_SOFT_EDGES}>
				<View ios={edges.over("top")} class={classes().header()} style={{ pointerEvents: "none" }} />
			</If>
		</>
	);

	const drawPanel = () => (
		<>
			<View class={classes().bar()}>
				<Menu
					placement="bottom"
					align="start"
					offset={6}
					popupClass={classes().popup()}
					popupEndingClass={classes().popupEnding()}
					onOpenChange={({ open }) => isListed.set(open)}
					trigger={
						<PickerButton
							testID="comparison"
							label={t("changes.comparison.current", { comparison: comparisonName() })}
							open={isListed()}
							placement="bottom"
							align="start"
						>
							<Text class={classes().comparison()}>{comparisonName()}</Text>
						</PickerButton>
					}
				>
					<Each of={COMPARISONS} key={(each) => each}>
						{(each) => (
							<MenuItem
								role="menuitemradio"
								checked={each() === comparison()}
								class={classes().item()}
								onSelect={() => comparison.set(each())}
							>
								<View class={classes().texts()}>
									<Text class={classes().title()}>{t(`changes.comparison.${each()}.title`)}</Text>
									<Text class={classes().detail()}>{t(`changes.comparison.${each()}.text`)}</Text>
								</View>
								<Icon glyph={checkIcon} size={14} class={classes().check()} />
							</MenuItem>
						)}
					</Each>
				</Menu>
				<View class={classes().space()} />
				<If when={repositories().length > 0}>
					<Text class={classes().count()}>{countText()}</Text>
					<LineCounts added={total().added} removed={total().removed} />
				</If>
				<IconButton
					testID="lookAgain"
					icon={rotateCwIcon}
					label={t(isLooking() ? "changes.looking" : "changes.look")}
					disabled={isLooking()}
					onPress={lookAgainNow}
				/>
			</View>
			{/* It stays in sight, wherever the person is in the list. */}
			{drawProblem()}
			<Scroll
				ref={(element) => (list = element)}
				class={classes().list()}
				fadingEdgeLength={12}
				contentClass={classes().listContent()}
				onLayout={({ bounds }) => height.set(bounds.size.height)}
			>
				{drawContent()}
			</Scroll>
		</>
	);

	// Another comparison has other files, so the person begins at its top.
	effect(() => {
		comparison();
		untracked(() => list?.scrollTo({ y: 0, animated: false }));
	});

	return (
		<View testID="changesPanel" class={classes().base()} onLayout={({ bounds }) => width.set(bounds.size.width)}>
			{isTouch ? drawPage() : drawPanel()}
		</View>
	);
}

function sum<Item>(items: readonly Item[], read: (item: Item) => number): number {
	return items.reduce((total, item) => total + read(item), 0);
}
