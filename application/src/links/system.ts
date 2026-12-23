import { UrlScheme } from "nsh";

/** Gives `open` each `jade://` link that the system hands over, the one that started the application included. */
export function listenToLinks(open: (link: string) => void) {
	UrlScheme.on("open", ({ url }) => {
		// NSH keeps the last link for `UrlScheme.url()`, and the link of a pairing carries a secret.
		UrlScheme.setUrl("jade://");
		open(url);
	});
}
