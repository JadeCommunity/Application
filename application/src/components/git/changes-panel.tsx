import type { SessionView, SessionViewProperties } from "../../views/registry";
import type { ChangedFolder, ChangedFile as File } from "./git-tools";
import type { Accessor } from "nsh";

import { Icon } from "@jade/components/icon";
import { SingleLine } from "@jade/components/single-line";
import { checkIcon, fileDiffIcon, gitBranchIcon } from "@jade/icons";
import { computed, Scroll, signal, Text, View } from "nsh";
import { Button, Menu, MenuItem } from "nsh/base";
import { t } from "nsh/i18n";

import { formatCount } from "../../sessions/format";
import { OpeningArrow } from "../atoms/opening-arrow";
import { PickerButton } from "../molecules/picker-button";
import { ChangedFile } from "./changed-file";
import { changesPanelClasses } from "./classes";
import { countChanges, GitToolsContext } from "./git-tools";
import { LineCounts } from "./line-counts";

const SCOPES = ["main", "uncommitted", "turn"] as const;

/** What git says about the folders in which a session works, beside its conversation. */
export const changesView: SessionView = {
	identifier: "changes",
	icon: fileDiffIcon,
	title: () => t("git.changes"),
	content: ChangesPanel,
	isSingle: true,
};

function ChangesPanel(properties: SessionViewProperties) {
	const { identifier } = properties.session;
	const tools = GitToolsContext();
	const classes = () => changesPanelClasses();

	const scope = signal<(typeof SCOPES)[number]>("main");
	const isListed = signal(false);
	const open = signal<ReadonlySet<string>>(new Set());
	const openOthers = signal<ReadonlySet<string>>(new Set());

	const folders = computed(() => tools?.foldersOf(identifier) ?? []);
	const files = computed(() => folders().flatMap((folder) => folder.files));

	const toggle = (held: ReadonlySet<string>, key: string) =>
		held.has(key) ? new Set([...held].filter((other) => other !== key)) : new Set([...held, key]);

	const drawFile = (folder: ChangedFolder, file: Accessor<File>, isOther = false) => {
		const key = `${folder.identifier}/${file().path}`;
		const isOfFile = (comment: { folder: string; path: string }) =>
			comment.folder === folder.identifier && comment.path === file().path;

		return (
			<ChangedFile
				file={file()}
				isOther={isOther}
				isOpen={open().has(key)}
				comments={tools?.commentsOf(identifier).filter(isOfFile) ?? []}
				onOpenChange={() => open.update((held) => toggle(held, key))}
				onComment={(side, line, text) =>
					tools?.comment(identifier, { folder: folder.identifier, path: file().path, side, line, text })
				}
				onRemoveComment={(comment) => tools?.removeComments(identifier, (other) => other.identifier === comment)}
			/>
		);
	};

	return (
		<View testID="changesPanel" class={classes().base()}>
			<View class={classes().bar()}>
				<Menu
					placement="bottom"
					align="start"
					offset={6}
					popupClass={classes().popup()}
					popupEndingClass={classes().popupEnding()}
					onOpenChange={(change) => isListed.set(change.open)}
					trigger={
						<PickerButton
							testID="changesScope"
							label={t("git.scope.label", { scope: t(`git.scope.${scope()}.title`) })}
							open={isListed()}
							placement="bottom"
							align="start"
						>
							<Text class={classes().scope()}>{t(`git.scope.${scope()}.title`)}</Text>
						</PickerButton>
					}
				>
					<Each of={SCOPES} key={(each) => each}>
						{(each) => (
							<MenuItem
								role="menuitemradio"
								checked={each() === scope()}
								class={classes().item()}
								onSelect={() => scope.set(each())}
							>
								<View class={classes().texts()}>
									<Text class={classes().title()}>{t(`git.scope.${each()}.title`)}</Text>
									<Text class={classes().detail()}>{t(`git.scope.${each()}.detail`)}</Text>
								</View>
								<Icon glyph={checkIcon} size={14} class={classes().check()} />
							</MenuItem>
						)}
					</Each>
				</Menu>
				<View class={classes().space()} />
				<Text class={classes().count()}>
					{t(files().length === 1 ? "git.oneFile" : "git.files", { count: formatCount(files().length) })}
				</Text>
				<LineCounts {...countChanges(files())} />
			</View>
			<Scroll class={classes().list()} fadingEdgeLength={12} contentClass={classes().listContent()}>
				<Each of={folders()} key={(folder) => folder.identifier}>
					{(folder) => (
						<View>
							<View class={classes().heading()}>
								<Text class={classes().repository()}>{folder().repository}</Text>
								<Icon glyph={gitBranchIcon} size={12} class={classes().branchIcon()} />
								<SingleLine
									text={folder().isOwn ? folder().branch : t("git.shared", { branch: folder().branch })}
									class={classes().branch()}
									onCutChange={() => {}}
								/>
								<If when={folders().length > 1}>
									<LineCounts {...countChanges(folder().files)} />
								</If>
							</View>
							<View class={classes().files()}>
								<Each of={folder().files} key={(file) => file.path}>
									{(file) => drawFile(folder(), file)}
								</Each>
							</View>
							<If when={folder().others.length > 0}>
								<Button
									testID="otherChanges"
									expanded={openOthers().has(folder().identifier)}
									class={classes().others()}
									onPress={() => openOthers.update((held) => toggle(held, folder().identifier))}
								>
									<Text class={classes().othersLabel()}>{t("git.others")}</Text>
									<Text class={classes().othersCount()}>{formatCount(folder().others.length)}</Text>
									<OpeningArrow isOpen={openOthers().has(folder().identifier)} />
								</Button>
								<If when={openOthers().has(folder().identifier)}>
									<View class={classes().files()}>
										<Each of={folder().others} key={(file) => file.path}>
											{(file) => drawFile(folder(), file, true)}
										</Each>
									</View>
								</If>
							</If>
						</View>
					)}
				</Each>
			</Scroll>
		</View>
	);
}
