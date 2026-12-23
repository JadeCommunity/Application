// Icon of @jade/components names the family of this font, so the import only registers it.
import "../assets/fonts/lucide.woff2";

import { LayoutAnimation, mount, reduceMotion, signal, View } from "nsh";
import { ResizablePanel, ResizablePanelGroup } from "nsh/base";
import { Window } from "nsh/desktop";

import { classes } from "./classes";
import { SessionPanel } from "./components/organisms/session-panel";
import { Sidebar } from "./components/organisms/sidebar";
import {
	REDUCED_FADE_MILLISECONDS,
	SIDEBAR_CLOSING_SECONDS,
	SIDEBAR_OPENING_SECONDS,
	sidebarFadeMilliseconds,
	spring,
} from "./motion";
import { sessions as fixtures } from "./sessions/fixtures";

/**
 * How the sidebar stands. A sidebar that closes stays drawn while it goes: it slides away, or with less motion it fades
 * where it is. Once closed it is hidden from the pointer, the keyboard and screen readers.
 */
type SidebarState = "open" | "closing" | "closed";

// The width the sidebar first opens at, and how far the person can drag it, as in the application on Rune (D-0091).
const SIDEBAR_WIDTH = 260;
const SIDEBAR_MINIMUM_WIDTH = 220;
const SIDEBAR_MAXIMUM_WIDTH = 400;

const styles = classes();

function Application() {
	const sessions = signal(fixtures);
	const selected = signal(fixtures[0].identifier);
	const search = signal("");
	const sidebar = signal<SidebarState>("open");
	const sidebarWidth = signal(SIDEBAR_WIDTH);
	let motions = 0;

	// With less motion a closing sidebar keeps its room until its fade ends, so that the fade can be seen.
	const sidebarTakesRoom = () => sidebar() === "open" || (sidebar() === "closing" && reduceMotion());

	const session = () => sessions().find((candidate) => candidate.identifier === selected()) ?? sessions()[0];
	const found = () => {
		const text = search().trim().toLowerCase();

		return sessions().filter((candidate) => `${candidate.project} ${candidate.title}`.toLowerCase().includes(text));
	};

	const send = (text: string) => {
		sessions.update((all) =>
			all.map((candidate) =>
				candidate.identifier === selected()
					? {
							...candidate,
							transcript: [
								...candidate.transcript,
								{
									identifier: String(candidate.transcript.length + 1),
									role: "person" as const,
									text,
								},
							],
						}
					: candidate,
			),
		);
	};

	// The sidebar's width springs and the panel follows it. A new motion starts from where the last one left the frames,
	// so a press halfway turns the sidebar back. The person's drags move the width without any of this.
	const showSidebar = (open: boolean) => {
		motions += 1;

		const motion = motions;
		const finish = () => {
			if (motion === motions && sidebar() === "closing") sidebar.set("closed");
		};

		if (reduceMotion()) {
			sidebar.set(open ? "open" : "closing");

			if (!open) setTimeout(finish, REDUCED_FADE_MILLISECONDS);

			return;
		}

		const seconds = open ? SIDEBAR_OPENING_SECONDS : SIDEBAR_CLOSING_SECONDS;

		LayoutAnimation.configureNext({ duration: seconds * 1000, update: spring(seconds) }, finish);
		sidebar.set(open ? "open" : "closing");
	};

	return (
		<ResizablePanelGroup
			class={styles.window()}
			handleClass={styles.handle()}
			handleAccessibilityLabel="Resize the sidebar"
			disabled={sidebar() !== "open"}
		>
			<ResizablePanel
				testID="sidebar"
				// A sidebar without room is 0 wide, and it opens again at the width the person dragged it to.
				size={sidebarTakesRoom() ? sidebarWidth() : 0}
				minSize={sidebarTakesRoom() ? SIDEBAR_MINIMUM_WIDTH : 0}
				maxSize={SIDEBAR_MAXIMUM_WIDTH}
				fixed
				onResize={({ size }) => sidebarWidth.set(size)}
				accessibilityElementsHidden={sidebar() !== "open"}
				class={styles.sidebarRegion({ sidebar: sidebar() })}
				style={{ transitionDuration: sidebarFadeMilliseconds(sidebar() === "open") }}
			>
				<View
					class={styles.sidebarContent()}
					// Unless the sidebar is open, its content keeps its width, so that nothing in it wraps as the panel closes.
					style={{ minWidth: sidebar() === "open" ? 0 : sidebarWidth() }}
				>
					<Sidebar
						sessions={found()}
						selected={selected()}
						search={search()}
						onSearch={(text) => search.set(text)}
						onSelect={(identifier) => selected.set(identifier)}
						onHide={() => showSidebar(false)}
					/>
				</View>
			</ResizablePanel>
			<ResizablePanel class={styles.panel({ sidebarHidden: !sidebarTakesRoom() })}>
				<SessionPanel
					session={session()}
					sidebarHidden={!sidebarTakesRoom()}
					onShowSidebar={() => showSidebar(true)}
					onSend={send}
				/>
			</ResizablePanel>
		</ResizablePanelGroup>
	);
}

mount(() => (
	<Window
		id="main"
		title="Jade"
		// The close button's top left corner, where the application on Rune put it (D-0109). The buttons' middle is then
		// 26 points from the top, on the line of the panel's top row, and the title bar is as high again below them.
		titleBar={{ style: "hidden", controlsOffset: { x: 16, y: 19 } }}
		defaultSize={{ width: 1200, height: 780 }}
	>
		<Application />
	</Window>
));
