import type { DraftImage } from "./images";

/** Drawings that stand in for the pictures of a person, in the tests and in `verify-application`. */
export type Picture = DraftImage & { name: string };

function draw(name: string, width: number, height: number, content: string): Picture {
	const markup = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${content}</svg>`;

	return { file: `data:image/svg+xml,${encodeURIComponent(markup)}`, mediaType: "image/png", width, height, name };
}

/** A window with a list, as wide as a screenshot. */
const window = draw(
	"Screenshot.png",
	1440,
	900,
	'<rect width="1440" height="900" fill="#dfe6e2"/><rect x="120" y="90" width="1200" height="720" rx="24" fill="#ffffff"/><rect x="120" y="90" width="320" height="720" rx="24" fill="#eef3f0"/><circle cx="165" cy="132" r="11" fill="#ed6a5e"/><circle cx="201" cy="132" r="11" fill="#f5bf4f"/><circle cx="237" cy="132" r="11" fill="#61c554"/><g fill="#b9c9c1"><rect x="156" y="200" width="240" height="26" rx="13"/><rect x="156" y="256" width="190" height="26" rx="13"/><rect x="156" y="312" width="216" height="26" rx="13"/></g><rect x="500" y="200" width="560" height="44" rx="12" fill="#1f5f46"/><g fill="#d3dbd7"><rect x="500" y="290" width="720" height="22" rx="11"/><rect x="500" y="334" width="680" height="22" rx="11"/><rect x="500" y="378" width="420" height="22" rx="11"/></g><rect x="500" y="640" width="720" height="110" rx="20" fill="none" stroke="#2fb984" stroke-width="5"/>',
);

/** The bars and the line of a chart. */
const chart = draw(
	"Chart.png",
	1200,
	800,
	'<rect width="1200" height="800" fill="#10201a"/><g stroke="#2c4439" stroke-width="3"><path d="M120 160H1120M120 320H1120M120 480H1120M120 640H1120"/></g><g fill="#2fb984"><rect x="170" y="430" width="110" height="210"/><rect x="350" y="350" width="110" height="290"/><rect x="530" y="390" width="110" height="250"/><rect x="710" y="240" width="110" height="400"/><rect x="890" y="180" width="110" height="460"/></g><path d="M225 400L405 300L585 340L765 190L945 120" fill="none" stroke="#f5bf4f" stroke-width="10"/>',
);

/** Hills under a sun, as a phone takes them upright. */
const hills = draw(
	"Hills.jpg",
	900,
	1200,
	'<rect width="900" height="1200" fill="#f7c59f"/><circle cx="640" cy="360" r="120" fill="#fff3d6"/><path d="M0 760Q240 560 480 740T900 660V1200H0Z" fill="#5f8f7a"/><path d="M0 920Q300 760 560 900T900 860V1200H0Z" fill="#2c5f4c"/><path d="M0 1060Q260 960 520 1050T900 1020V1200H0Z" fill="#173b2f"/>',
);

/** A strip that is far wider than high. */
const strip = draw(
	"Timeline.png",
	2400,
	300,
	'<rect width="2400" height="300" fill="#24313b"/><path d="M120 150H2280" stroke="#7d93a3" stroke-width="8"/><g fill="#7cc4ff"><circle cx="300" cy="150" r="42"/><circle cx="820" cy="150" r="42"/><circle cx="1340" cy="150" r="42"/><circle cx="2060" cy="150" r="42"/></g>',
);

/** A mark that is smaller than the place where a message shows it. */
const mark = draw(
	"Mark.png",
	32,
	32,
	'<rect width="32" height="32" rx="8" fill="#2fb984"/><path d="M9 17l5 5 9-11" fill="none" stroke="#ffffff" stroke-width="3"/>',
);

/** What shows the picture `file` a second time, as an image of its own: a comment changes nothing of a drawing. */
export function copyPicture(file: string, number: number): string {
	return `${file}${encodeURIComponent(`<!--${number}-->`)}`;
}

export const pictures = { window, chart, hills, strip, mark } as const;
