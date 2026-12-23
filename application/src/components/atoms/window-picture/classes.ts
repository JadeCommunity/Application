import { tv } from "tailwind-variants/lite";

// Places and sizes are parts of the picture, so that the drawing is the same at any width. The dots and the button have
// whole points instead, because a part of so little rounds to an oval.
export const windowPictureClasses = tv({
	slots: {
		base: "corner-squircle @container aspect-[510/276] w-full overflow-hidden rounded-md border",
		sidebar: "absolute inset-y-0 left-0 w-[22%] border-r",
		search: "absolute inset-x-[14%] top-[8%] h-[8%] rounded-full border",
		sessions: "absolute inset-x-[14%] top-[22%] h-[27%] justify-between",
		session: "h-[26%] rounded-full",
		message: "absolute top-[11%] left-[48%] h-[9%] w-[24%] rounded-full",
		answer: "absolute top-[28%] left-[27%] h-[15%] w-[34%] justify-between",
		answerLine: "h-[33%] rounded-full opacity-20 last:w-[76%]",
		panel: "corner-squircle absolute top-[8%] right-[5%] h-[46%] w-[20%] justify-evenly rounded-sm border shadow-sm",
		state: "flex-row items-center gap-[8%] px-[11%]",
		stateDot: "size-[3px] rounded-full",
		stateLine: "h-[2px] w-[45%] rounded-full opacity-20",
		composer:
			"corner-squircle absolute bottom-[8%] left-[26%] h-[15%] w-[68%] flex-row items-center justify-between rounded-sm border px-[2%]",
		prompt: "h-[28%] w-[32%] rounded-full opacity-20",
		send: "size-1 rounded-full @[110px]:size-1.5 @[160px]:size-2",
	},
});
