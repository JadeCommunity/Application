import type { Accessor, NotificationPermission, Notifications } from "nsh";

import { openUrl, signal, untracked } from "nsh";

/** The notifications of the system. A test gives its own, because the ones of NSH show on the screen of the person. */
export type SystemNotifications = Pick<
	typeof Notifications,
	"permission" | "requestPermission" | "show" | "close" | "closeAll" | "on"
>;

/** Whether the system lets Jade show notifications. */
export type NotificationAccess = {
	/** What the system said last. There is nothing before it answered once. */
	permission: Accessor<NotificationPermission | undefined>;

	/** Asks the system what it is now, without a question to the person, who can change it in the settings of the system. */
	refresh: () => Promise<void>;

	/** Has the system ask the person, unless it did before. It resolves with whether notifications can show. */
	request: () => Promise<boolean>;
};

export function createAccess(system: SystemNotifications): NotificationAccess {
	const permission = signal<NotificationPermission>();

	const refresh = async () => permission.set(await system.permission());

	return {
		permission,
		refresh,
		request: async () => {
			await refresh();

			if (untracked(permission) === "default") permission.set(await system.requestPermission());

			return untracked(permission) === "granted";
		},
	};
}

/** Opens the page of this application in the notifications of System Settings. */
export async function openSystemSettings(application: string) {
	await openUrl(`x-apple.systempreferences:com.apple.Notifications-Settings.extension?id=${application}`);
}
