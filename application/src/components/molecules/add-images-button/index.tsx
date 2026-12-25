import { Icon } from "@jade/components/icon";
import { Tooltip } from "@jade/components/tooltip";
import { imagePlusIcon } from "@jade/icons";
import { Button } from "nsh/base";
import { t } from "nsh/i18n";

import { addImagesButtonClasses } from "./classes";

type AddImagesButtonProperties = {
	/** The side of the button where its tooltip goes. */
	placement: "top" | "bottom";

	onPress: () => void;
};

/** Opens the dialog of the system that picks images, from the row under a composer. */
export function AddImagesButton(properties: AddImagesButtonProperties) {
	return (
		<Button
			testID="addImages"
			accessibilityLabel={t("images.add")}
			tooltip={<Tooltip label={t("images.add")} placement={properties.placement} align="start" />}
			class={addImagesButtonClasses().base()}
			onPress={properties.onPress}
		>
			<Icon glyph={imagePlusIcon} />
		</Button>
	);
}
