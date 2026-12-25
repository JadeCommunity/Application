/**
 * The ring of a control that the keyboard reached, as classes for the `base` of its `tv`. A press shows none. The gap
 * keeps it apart from a control of the ring's own color.
 *
 * NSH draws it inside of the control where an ancestor would clip it, and also where the control is further down in what
 * scrolls than its region is high. A fill in the accent hides it there, and a picture can, so such a control has
 * `outerFocusRing`.
 */
export const focusRing = "focus-visible:outline-primary focus-visible:outline-2 focus-visible:outline-offset-2";

/**
 * The same ring, which NSH never draws inside. It is for a view in the control that is as large and has its corners. The
 * control has `group` and clips nothing, and what clips around it leaves 4 points of room.
 */
export const outerFocusRing =
	"group-focus-visible:outline-primary group-focus-visible:outline-2 group-focus-visible:outline-offset-2";
