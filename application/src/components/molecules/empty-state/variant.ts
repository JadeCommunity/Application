import { signal } from "nsh";

export type EmptyVariant = "today" | "firstRow" | "rail" | "centre";

/** Which of the variants of T-0238 shows. It is of the trial alone, and goes with the choice of the owner. */
export const emptyVariant = signal<EmptyVariant>("firstRow");
