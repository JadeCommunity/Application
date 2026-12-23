import { openUrl } from "nsh";

const WEB_PROTOCOLS = ["http:", "https:"];

/**
 * Opens a web page in the browser of the person. The address comes from an agent, so one that would open another program
 * or a file does nothing.
 */
export function openWebPage(address: string): void {
	const page = URL.parse(address);

	if (page && WEB_PROTOCOLS.includes(page.protocol)) void openUrl(page.href);
}
