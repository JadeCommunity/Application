import type { ViewRef } from "nsh";

import { nativeComponent, platform, token, View } from "nsh";
import { Switch as BaseSwitch } from "nsh/base";

import { switchClasses } from "./classes";

type SwitchProperties = {
	checked: boolean;

	/** What it turns on, for screen readers. */
	label: string;

	/** The element whose text screen readers read after the label. */
	describedBy?: ViewRef | null;

	/** Takes the element of the switch, such as to focus it. */
	ref?: (element: ViewRef) => void;

	/** Where the switch sits in its parent, as classes of layout. */
	class?: string;

	onChange: (checked: boolean) => void;
};

/** The switch of UIKit, from `jade-phone`. */
const NativeSwitch = nativeComponent<
	{ look: { label: string; isOn: boolean; tint: string } },
	{ change: { isOn: boolean } }
>("jade.switch", { props: ["look"], events: ["change"] });

/** Turns something on or off, at once. An iPhone has the switch of its system. */
export function Switch(properties: SwitchProperties) {
	return platform.os === "ios" ? SystemSwitch(properties) : DrawnSwitch(properties);
}

function SystemSwitch(properties: SwitchProperties) {
	return (
		<View
			class={properties.class}
			// NSH does not know that a native control took a press, which would reach what is around it too.
			accessible={false}
			onPress={() => {}}
		>
			<NativeSwitch
				look={{ label: properties.label, isOn: properties.checked, tint: token("primary") }}
				onChange={({ isOn }) => properties.onChange(isOn)}
			/>
		</View>
	);
}

function DrawnSwitch(properties: SwitchProperties) {
	const classes = () => switchClasses({ touch: !platform.desktop });

	return (
		<BaseSwitch
			ref={properties.ref}
			checked={properties.checked}
			accessibilityLabel={properties.label}
			accessibilityDescribedBy={properties.describedBy}
			class={classes().base({ class: properties.class })}
			trackClass={classes().track()}
			thumbClass={classes().thumb()}
			onChange={({ checked }) => properties.onChange(checked)}
		>
			<View class={classes().ring()} />
		</BaseSwitch>
	);
}
