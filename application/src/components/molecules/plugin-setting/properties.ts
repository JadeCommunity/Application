import type { KeptDraft } from "../../../plugins/draft-memory";
import type { RequestOutcome, Setting, SettingControl, SettingValue } from "jade-client";
import type { ViewRef } from "nsh";

export type ControlType = SettingControl["type"];

/** What the control of a setting has, with the control of the host narrowed to its type. */
export type ControlProperties<Type extends ControlType = ControlType> = {
	/** The title of the setting. */
	label: string;

	describedBy?: ViewRef | null;
	setting: Setting & { control: Extract<SettingControl, { type: Type }> };

	/** Gives what the person made of the setting before, or a draft without a change. */
	takeDraft: <Value>(saved: Value) => KeptDraft<Value>;

	/** Tells what is wrong with what the person entered, or that nothing is. */
	onProblem: (problem?: string) => void;

	/** Gives the setting another value, or its default without one. */
	onChange: (value?: SettingValue) => Promise<RequestOutcome>;
};

/** Whether the host keeps a value that the person set, and can take back. */
export function canReset(setting: Setting): boolean {
	return setting.source !== "default" && setting.source !== "file";
}
