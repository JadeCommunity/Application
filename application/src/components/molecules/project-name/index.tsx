import type { KeptDraft } from "../../../plugins/draft-memory";
import type { SettingControlProperties } from "../../../settings/pages";
import type { RequestOutcome } from "jade-client";

import { TextField } from "@jade/components/text-field";
import { platform } from "nsh";
import { t } from "nsh/i18n";

import { createDraft } from "../../../plugins/draft";
import { projectNameClasses } from "./classes";

type ProjectNameProperties = SettingControlProperties & {
	/** The name that the host has. */
	name: string;

	/** Gives what the person wrote before, when the host does not have it. */
	takeDraft: (saved: string) => KeptDraft<string>;

	onChange: (name: string) => Promise<RequestOutcome>;
};

/** The field with the name of a project. Return and leaving the field send it, and Escape goes back to the one of the host. */
export function ProjectName(properties: ProjectNameProperties) {
	const classes = () => projectNameClasses({ touch: !platform.desktop });
	const saved = () => properties.name;

	const draft = createDraft<string>({
		saved,
		fallback: saved,
		take: properties.takeDraft,
		check: (name) => (name.trim() === "" ? t("failures.reasons.nameEmpty") : undefined),
		send: (name = saved()) => properties.onChange(name),
		onProblem: properties.onProblem,
	});

	// The host takes the space around a name away.
	const commit = () => {
		const name = draft.value().trim();

		if (name !== "") draft.write(name);

		draft.commit();
	};

	return (
		<TextField
			verbatim
			atEnd
			label={properties.label}
			describedBy={properties.describedBy}
			value={draft.value()}
			invalid={draft.hasProblem()}
			class={classes().base()}
			onChange={draft.write}
			onSubmit={commit}
			onEscape={draft.isChanged() ? draft.discard : undefined}
			onBlur={commit}
		/>
	);
}
