import type { InputRef } from "nsh";

import { searchIcon, xIcon } from "@jade/icons";

import { Field } from "../field";
import { Icon } from "../icon";
import { IconButton } from "../icon-button";
import { searchFieldClasses } from "./classes";

type SearchFieldProperties = {
	/** Gives the input, to move the keyboard to it. */
	ref?: (input: InputRef) => void;

	value: string;
	label: string;
	placeholder: string;

	/** What the button that empties the field does. Escape does the same. */
	clearLabel: string;

	/** Where the field sits in its parent, as classes of layout. */
	class?: string;

	onChange: (text: string) => void;

	/** The person pressed Return, which leaves the focus in the field. */
	onSubmit?: () => void;

	/** The person pressed Down, which goes on to the results. */
	onDown?: () => void;
};

export function SearchField(properties: SearchFieldProperties) {
	let input: InputRef | undefined;

	const classes = () => searchFieldClasses();

	// The button goes away with the text, so the focus moves on to the input.
	const clear = () => {
		properties.onChange("");
		input?.focus();
	};

	return (
		<Field
			ref={(element) => {
				input = element;
				properties.ref?.(element);
			}}
			value={properties.value}
			label={properties.label}
			placeholder={properties.placeholder}
			start={<Icon glyph={searchIcon} size={14} class={classes().icon()} />}
			end={
				<If when={properties.value !== ""}>
					<IconButton icon={xIcon} label={properties.clearLabel} class={classes().clear()} onPress={clear} />
				</If>
			}
			testID="searchField"
			class={classes().base({ class: properties.class })}
			inputClass={classes().input()}
			onChange={properties.onChange}
			onSubmit={properties.onSubmit}
			onDown={properties.onDown}
			onEscape={properties.value === "" ? undefined : clear}
		/>
	);
}
