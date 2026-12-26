import type { SettingsSection } from "../../src/settings/pages";

import { Select } from "@jade/components/select";
import { TextField } from "@jade/components/text-field";
import { signal } from "nsh";
import { t } from "nsh/i18n";

const USES = ["never", "asked", "always"] as const;
const FIELDS = [
	["create", 'git twig new -b "$JADE_BRANCH" "$JADE_WORKTREE"'],
	["remove", 'git twig remove "$JADE_WORKTREE"'],
	["enter", "devenv allow && devenv shell -- true"],
	["leave", ""],
] as const;

/** What the plugin of git adds to the page of a project. */
export function gitSection(): SettingsSection {
	const use = signal<string>("asked");

	return {
		title: () => t("git.settings.section"),
		settings: [
			{
				key: "use",
				title: () => t("git.settings.use"),
				description: () => t("git.settings.useDescription"),
				control: ({ label, describedBy }) => (
					<Select
						label={label}
						describedBy={describedBy}
						options={USES.map((value) => ({ value, title: t(`git.settings.${value}`) }))}
						value={use()}
						onChange={(value) => use.set(value)}
					/>
				),
			},
			...FIELDS.map(([key, initial]) => ({
				key,
				title: () => t(`git.settings.${key}`),
				description: () => t(`git.settings.${key}Description`),
				wide: true,
				control: ({ label }: { label: string }) => {
					const value = signal<string>(initial);

					return <TextField verbatim label={label} value={value()} onChange={(text) => value.set(text)} />;
				},
			})),
		],
	};
}
