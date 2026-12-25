import type { KeptDraft } from "../../../plugins/draft-memory";
import type { HostSetting, HostSettingControl, HostSettingValue, RequestOutcome } from "jade-client";
import type { ViewRef } from "nsh";

export type ControlKind = HostSettingControl["kind"];

/** What the control of a setting has, with the control of the host narrowed to its kind. */
export type ControlProperties<Kind extends ControlKind = ControlKind> = {
	/** The title of the setting. */
	label: string;

	describedBy?: ViewRef | null;
	setting: HostSetting & { control: Extract<HostSettingControl, { kind: Kind }> };

	/** Gives what the person made of the setting before, or a draft without a change. */
	takeDraft: <Value>(saved: Value) => KeptDraft<Value>;

	/** Tells what is wrong with what the person entered, or that nothing is. */
	onProblem: (problem?: string) => void;

	/** Gives the setting another value, or its default without one. */
	onChange: (value?: HostSettingValue) => Promise<RequestOutcome>;
};

/** Whether the profile keeps a value, which the person can take back. */
export function canReset(setting: HostSetting): boolean {
	return setting.source === "profile";
}
