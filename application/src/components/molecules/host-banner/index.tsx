import type { HostLink } from "../../../host/link";

import { Banner } from "@jade/components/banner";
import { t } from "nsh/i18n";

import { explainHost } from "../../../host/texts";
import { conversationWidth } from "../../conversation-width";

type HostBannerProperties = {
	host: HostLink;

	/** The person pressed the button of the banner. */
	onAct: () => void;
};

/** Says above what the person reads that the host is away, or that it cannot be used, for as long as that is so. */
export function HostBanner(properties: HostBannerProperties) {
	const act = (request: () => void) => () => {
		request();
		properties.onAct();
	};

	const action = () => {
		const { host } = properties;
		const notice = host.notice();

		if (notice?.kind === "notStarted" || notice?.kind === "versionNotSupported")
			return { label: t("host.tryAgain"), onPress: act(host.tryAgain) };

		const hasLog = notice?.kind === "reconnecting" && Boolean(notice.logFile);

		return hasLog ? { label: t("host.openLog"), onPress: act(host.openLog) } : undefined;
	};

	return (
		<If when={properties.host.notice()}>
			{(notice) => {
				const texts = () => explainHost(notice());

				return (
					<Banner attention text={texts().reason || texts().title} action={action()} surfaceClass={conversationWidth} />
				);
			}}
		</If>
	);
}
