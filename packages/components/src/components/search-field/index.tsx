import { searchIcon } from "@jade/icons";
import { View } from "nsh";
import { Input } from "nsh/base";

import { Icon } from "../icon";
import { searchFieldClasses } from "./classes";

type SearchFieldProperties = {
	value: string;
	label: string;
	placeholder: string;

	/** Where the field sits in its parent, as classes of layout. */
	class?: string;

	onChange: (text: string) => void;
};

export function SearchField(properties: SearchFieldProperties) {
	const classes = () => searchFieldClasses();

	return (
		<View class={classes().base({ class: properties.class })}>
			<Icon glyph={searchIcon} size={14} class={classes().icon()} />
			<Input
				value={properties.value}
				onChange={({ value }) => properties.onChange(value)}
				placeholder={properties.placeholder}
				accessibilityLabel={properties.label}
				class={classes().input()}
			/>
		</View>
	);
}
