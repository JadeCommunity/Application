import type { ProjectColor, ProjectLook } from "../../../sessions/project-look";
import type { ViewRef } from "nsh";

import { Tooltip } from "@jade/components/tooltip";
import { platform } from "nsh";
import { Radio, RadioGroup } from "nsh/base";
import { t } from "nsh/i18n";

import { chosenColor, PROJECT_COLORS } from "../../../sessions/project-look";
import { ProjectMark } from "../../atoms/project-mark";
import { projectColorPickerClasses } from "./classes";

type ProjectColorPickerProperties = {
	/** What the choice is about, for screen readers. */
	label: string;

	/** The element whose text screen readers read after the label. */
	describedBy?: ViewRef | null;

	project: ProjectLook;

	/** The person chose a color, or the automatic one without a name. */
	onPick: (color?: ProjectColor) => void;
};

const CHOICES = ["automatic", ...PROJECT_COLORS] as const;

/** The choice of the color of a project, from its mark in each of them. The first one is that of its folder. */
export function ProjectColorPicker(properties: ProjectColorPickerProperties) {
	const classes = (automatic = false) => projectColorPickerClasses({ touch: !platform.desktop, automatic });
	const picked = () => chosenColor(properties.project) ?? "automatic";

	return (
		<RadioGroup
			axis="horizontal"
			accessibilityLabel={properties.label}
			accessibilityDescribedBy={properties.describedBy}
			class={classes().base()}
		>
			<Each of={CHOICES}>
				{(choice) => {
					const name = () => t(`settings.projects.color.${choice()}`);
					const color = () => {
						const current = choice();

						return current === "automatic" ? undefined : current;
					};

					const tooltip = <Tooltip label={name()} />;

					return (
						<Radio
							checked={choice() === picked()}
							accessibilityLabel={name()}
							tooltip={tooltip}
							class={classes(choice() === "automatic").color()}
							onChange={() => properties.onPick(color())}
						>
							<ProjectMark project={{ ...properties.project, color: color() }} />
						</Radio>
					);
				}}
			</Each>
		</RadioGroup>
	);
}
