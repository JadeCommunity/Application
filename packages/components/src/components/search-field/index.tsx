import { searchIcon } from "@jade/icons";
import { View } from "nsh";
import { Input } from "nsh/base";

import { Icon } from "../icon";
import { classes } from "./classes";

type SearchFieldProperties = {
	value: string;
	label: string;
	placeholder: string;

	/** Where the field sits in its parent, as classes of layout. */
	class?: string;

	onChange: (text: string) => void;
};

const styles = classes();

export function SearchField(properties: SearchFieldProperties) {
	return (
		<View class={styles.field({ class: properties.class })}>
			<Icon glyph={searchIcon} size={14} class={styles.icon()} />
			<Input
				value={properties.value}
				onChange={({ value }) => properties.onChange(value)}
				placeholder={properties.placeholder}
				accessibilityLabel={properties.label}
				class={styles.input()}
			/>
		</View>
	);
}
