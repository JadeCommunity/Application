import { host, mount, signal, Text, View } from "nsh";
import { DiffView } from "nsh/base";
import { Window } from "nsh/desktop";

type Form = "texts" | "patch" | "files";

const LINES = 50_000;
const before = Array.from({ length: LINES }, (_, index) => `line ${index} of the file before`);
const after = Array.from({ length: LINES }, (_, index) => `line ${index} of the file after`);

const patch = `diff --git a/one.txt b/one.txt\n--- a/one.txt\n+++ b/one.txt\n@@ -1,${LINES} +1,${LINES} @@\n${before.map((line) => `-${line}`).join("\n")}\n${after.map((line) => `+${line}`).join("\n")}\n`;

const files = Array.from({ length: 200 }, (_, file) => {
	const of = (sign: string, word: string) =>
		Array.from({ length: 250 }, (_unused, index) => `${sign}line ${index} of ${file}${word}`).join("\n");

	return `diff --git a/file-${file}.txt b/file-${file}.txt\n--- a/file-${file}.txt\n+++ b/file-${file}.txt\n@@ -1,250 +1,250 @@\n${of("-", "")}\n${of("+", ", changed")}\n`;
}).join("");

const shown = signal<Form | undefined>(undefined);
const milliseconds = signal<number | undefined>(undefined);
let start = 0;

// How long a change of 100,000 lines takes until its first lines show: as two texts, as a patch of one file and of 200.
host.on<Form>("show", (form) => {
	milliseconds.set(undefined);
	start = performance.now();
	shown.set(form);
});

host.on("hide", () => shown.set(undefined));

const drawn = () => {
	if (milliseconds() === undefined) milliseconds.set(performance.now() - start);
};

mount(() => (
	<Window id="main" defaultSize={{ width: 440, height: 780 }}>
		<View class="bg-background flex-1">
			<Text testID="milliseconds">{String(Math.round(milliseconds() ?? -1))}</Text>
			<If when={shown()}>
				{(form) => (
					<DiffView
						oldValue={form() === "texts" ? before.join("\n") : undefined}
						newValue={form() === "texts" ? after.join("\n") : undefined}
						patch={form() === "patch" ? patch : form() === "files" ? files : undefined}
						layout="unified"
						softWrap
						fontSize={12}
						class="flex-1"
						onVisibleRangeChange={drawn}
					/>
				)}
			</If>
		</View>
	</Window>
));
