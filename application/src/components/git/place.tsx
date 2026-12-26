import type { ProjectPlaces } from "./git-tools";

import { Icon } from "@jade/components/icon";
import { IconButton } from "@jade/components/icon-button";
import { checkIcon, folderIcon, gitBranchIcon, gitBranchPlusIcon, messageSquareIcon, xIcon } from "@jade/icons";
import { computed, signal, Text, View } from "nsh";
import { Button, Menu, MenuItem } from "nsh/base";
import { t } from "nsh/i18n";

import { formatCount } from "../../sessions/format";
import { PickerButton } from "../molecules/picker-button";
import { PICKER_MARGIN } from "../picker-room";
import { placeClasses } from "./classes";
import { GitToolsContext } from "./git-tools";

type PlacePickerProperties = {
	/** The name of the project of the new session. */
	project?: string;
	placement: "top" | "bottom";
	onPick: () => void;
};

/** Where a new session works: in the folder of its project, in a new worktree or in one that is there. */
export function PlacePicker(properties: PlacePickerProperties) {
	const tools = GitToolsContext();
	const places = computed(() => tools?.placesOf(properties.project));

	return <If when={places()}>{(shown) => <Picker {...properties} places={shown()} />}</If>;
}

type PickerProperties = PlacePickerProperties & { places: ProjectPlaces };

function Picker(properties: PickerProperties) {
	const tools = GitToolsContext();
	const isOpen = signal(false);
	const classes = () => placeClasses();
	const place = () => tools?.place() ?? { picked: "folder", repositories: [] };
	const hasSeveral = () => properties.places.repositories.length > 0;

	const name = () => {
		const { picked, repositories } = place();

		if (picked === "folder") return t("git.place.folder.short");

		if (picked !== "new")
			return properties.places.worktrees.find(({ identifier }) => identifier === picked)?.name ?? "";

		return hasSeveral() && repositories.length > 1
			? t("git.place.new.several", { count: formatCount(repositories.length) })
			: t("git.place.new.short");
	};

	const folderDetail = () => {
		const { branch, repositories, sessionsInFolder } = properties.places;

		if (branch === undefined) return t("git.place.folder.repositories", { count: formatCount(repositories.length) });

		return t("git.place.folder.detail", { branch, count: formatCount(sessionsInFolder) });
	};

	const pick = (picked: string) => {
		tools?.pickPlace({ ...place(), picked });
		properties.onPick();
	};

	const drawItem = (picked: string, title: string, detail: string) => (
		<MenuItem
			role="menuitemradio"
			checked={place().picked === picked}
			class={classes().item()}
			onSelect={() => pick(picked)}
		>
			<View class={classes().texts()}>
				<Text class={classes().title()}>{title}</Text>
				<Text class={classes().detail()}>{detail}</Text>
			</View>
			<Icon glyph={checkIcon} size={14} class={classes().check()} />
		</MenuItem>
	);

	const toggle = (repository: string) => {
		const { repositories } = place();

		tools?.pickPlace({
			picked: "new",
			repositories: repositories.includes(repository)
				? repositories.filter((other) => other !== repository)
				: [...repositories, repository],
		});
	};

	return (
		<Menu
			placement={properties.placement}
			align="start"
			offset={6}
			margin={PICKER_MARGIN}
			popupClass={classes().popup()}
			popupEndingClass={classes().popupEnding()}
			onOpenChange={({ open }) => isOpen.set(open)}
			trigger={
				<PickerButton
					testID="placePicker"
					label={t("git.place.label", { place: name() })}
					open={isOpen()}
					placement={properties.placement}
					align="start"
				>
					<Icon glyph={place().picked === "folder" ? folderIcon : gitBranchPlusIcon} class={classes().icon()} />
					<Text class={classes().name()}>{name()}</Text>
				</PickerButton>
			}
		>
			{drawItem("folder", t("git.place.folder.title"), folderDetail())}
			{drawItem(
				"new",
				t(hasSeveral() ? "git.place.new.severalTitle" : "git.place.new.title"),
				t(hasSeveral() ? "git.place.new.severalDetail" : "git.place.new.detail", {
					command: properties.places.command,
				}),
			)}
			<If when={hasSeveral()}>
				<Text class={classes().group()}>{t("git.place.repositories")}</Text>
				<Each of={properties.places.repositories} key={(repository) => repository}>
					{(repository) => (
						<MenuItem
							role="menuitemcheckbox"
							checked={place().repositories.includes(repository())}
							closeOnSelect={false}
							class={classes().repository()}
							onSelect={() => toggle(repository())}
						>
							<Text class={classes().title({ class: "flex-1" })}>{repository()}</Text>
							<Icon glyph={checkIcon} size={14} class={classes().check()} />
						</MenuItem>
					)}
				</Each>
			</If>
			<If when={properties.places.worktrees.length > 0}>
				<Text class={classes().group()}>{t("git.place.existing")}</Text>
				<Each of={properties.places.worktrees} key={(worktree) => worktree.identifier}>
					{(worktree) =>
						drawItem(
							worktree().identifier,
							worktree().name,
							worktree().session === undefined
								? t("git.place.free")
								: t("git.place.taken", { session: worktree().session ?? "" }),
						)
					}
				</Each>
			</If>
		</Menu>
	);
}

type PlaceMarkProperties = { session: string; isShort: boolean };

/** The branch of a session that has a worktree, in its header. A press opens its changes. */
export function PlaceMark(properties: PlaceMarkProperties) {
	const tools = GitToolsContext();
	const classes = () => placeClasses();
	const own = computed(() => tools?.foldersOf(properties.session).filter(({ isOwn }) => isOwn) ?? []);
	const name = () => (own().length > 1 ? t("git.worktrees", { count: formatCount(own().length) }) : own()[0]?.branch);

	return (
		<If when={own().length > 0}>
			<Button
				testID="placeMark"
				accessibilityLabel={t("git.openChanges", { branch: name() ?? "" })}
				class={classes().mark()}
				onPress={() => tools?.open(properties.session)}
			>
				<Icon glyph={gitBranchIcon} size={14} class={classes().icon()} />
				<If when={!properties.isShort}>
					<Text class={classes().markName()}>{name() ?? ""}</Text>
				</If>
			</Button>
		</If>
	);
}

type CommentsNoticeProperties = { session: string };

/** Says over the text of a composer how many comments go with it. */
export function CommentsNotice(properties: CommentsNoticeProperties) {
	const tools = GitToolsContext();
	const classes = () => placeClasses();
	const count = () => tools?.commentsOf(properties.session).length ?? 0;

	return (
		<View testID="commentsNotice" class={classes().notice()}>
			<Icon glyph={messageSquareIcon} size={14} class={classes().noticeIcon()} />
			<Text class={classes().noticeText()}>
				{t(count() === 1 ? "git.comment.oneGoes" : "git.comment.go", { count: formatCount(count()) })}
			</Text>
			<IconButton
				icon={xIcon}
				label={t("git.comment.removeAll")}
				tooltipPlacement="top"
				class={classes().noticeClose()}
				onPress={() => tools?.removeComments(properties.session)}
			/>
		</View>
	);
}
