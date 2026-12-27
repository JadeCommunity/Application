import { signal } from "nsh";

export type TabsVariant = "today" | "chosen" | "every" | "list";

/** Which drawing of the row of the agents shows (T-0237). It goes once the owner chose. */
export const tabsVariant = signal<TabsVariant>("today");

/** What the panel starts with in a case of the drawings. */
export const tabsCase: { tab?: string; query?: string; isOpen?: boolean } = {};
