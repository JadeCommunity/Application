import { searchIcon } from "@jade/icons";

import { Field } from "../field";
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
		<Field
			value={properties.value}
			label={properties.label}
			placeholder={properties.placeholder}
			start={<Icon glyph={searchIcon} size={14} class={classes().icon()} />}
			testID="searchField"
			class={classes().base({ class: properties.class })}
			inputClass={classes().input()}
			onChange={properties.onChange}
		/>
	);
}
