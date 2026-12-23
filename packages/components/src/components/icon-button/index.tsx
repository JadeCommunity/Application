import type { Glyph } from "@jade/icons";

import { View } from "nsh";

import { Icon } from "../icon";
import { classes } from "./classes";

type IconButtonProperties = {
	icon: Glyph;
	label: string;
	variant?: "ghost" | "primary";
	disabled?: boolean;
	onPress: () => void;
};

const styles = classes();

export function IconButton(properties: IconButtonProperties) {
	return (
		<View
			role="button"
			accessibilityLabel={properties.label}
			disabled={properties.disabled}
			class={styles.button({ variant: properties.variant })}
			onPress={properties.onPress}
		>
			<Icon glyph={properties.icon} class={styles.icon({ variant: properties.variant })} />
		</View>
	);
}
