import type { ViewRef } from "nsh";

import { Switch } from "@jade/components/switch";
import { signal } from "nsh";

type PluginSwitchProperties = {
	isOn: boolean;
	label: string;
	describedBy?: ViewRef | null;

	/** Turns the plugin on or off, and says whether that happened. The person can keep it as it was. */
	onSwitch: (enabled: boolean) => Promise<boolean>;
};

/**
 * The switch of a plugin. It stands as the person left it while the host ends what runs, which can take seconds. Whoever
 * presses it again meanwhile gets that afterwards.
 */
export function PluginSwitch(properties: PluginSwitchProperties) {
	const wanted = signal<boolean>();

	const press = async (enabled: boolean) => {
		const isRunning = wanted() !== undefined;

		wanted.set(enabled);

		if (isRunning) return;

		for (let asked = !enabled; asked !== wanted();) {
			asked = wanted() ?? asked;

			if (!(await properties.onSwitch(asked))) break;
		}

		wanted.set(undefined);
	};

	return (
		<Switch
			label={properties.label}
			describedBy={properties.describedBy}
			checked={wanted() ?? properties.isOn}
			onChange={(enabled) => void press(enabled)}
		/>
	);
}
