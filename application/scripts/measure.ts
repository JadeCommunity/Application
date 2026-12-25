// Measures what the engine of NSH does for each thing that a person does, in a release build of the application with long
// transcripts and a host that answers at once (application/test/performance/application.tsx). As for a person, and unlike in
// `nsh test`, NSH leaves out what is out of sight.
//
//   bun application/scripts/measure.ts [<rounds>]
//
// Run it from the root of a checkout, in its shell. A step has the time of its handlers and turns together, the longest turn,
// which is what a frame waits for, and the operations, which are the same on every machine. The times are the median of the
// rounds and their 95th percentile, and mean little while the machine is busy.
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const ENTRY = "application/test/performance/application.tsx";

const open = (length: string) => `await app.press("text:Transcript ${length} >> nth=0")`;
const act = (name: string) => `await app.press("id:${name}")`;
const STREAM = `${act("stream")}; await app.wait(5500)`;

const STEPS = {
	"open 1,000 entries": open("medium"),
	"open 20 entries": open("short"),
	"open 10,000 entries": open("long"),
	"stream in 10,000 entries": STREAM,
	"go back to 20 entries": open("short"),
	"stream in 20 entries": STREAM,
	"a turn starts": act("turn starts"),
	"write in the composer": 'await app.type("label:Prompt", "Hello")',
	"open the command center": 'await app.keyboard.press("mod+k")',
	"close it": 'await app.keyboard.press("escape")',
	"hide the sidebar": 'await app.keyboard.press("mod+b")',
	"show the sidebar": 'await app.keyboard.press("mod+b")',
	"list 1,000 sessions": act("many sessions"),
	"open 1,000 entries beside them": open("medium"),
	"a turn ends beside them": act("turn ends"),
	"a key in the search": 'await app.type("label:Search sessions", "s")',
	"another key": 'await app.type("label:Search sessions", "e")',
	"open the settings": 'await app.keyboard.press("mod+,")',
};

type Work = { all: number; longest: number; operations: number };

/** Reads the lines that `--trace` wrote during a step. */
function readWork(lines: string): Work {
	const work = { all: 0, longest: 0, operations: 0 };
	let handlers = 0;

	for (const [, kind, amount] of lines.matchAll(/ (event js:|turn:|commit:) (\d+)/g)) {
		const value = Number(amount);

		if (kind === "commit:") {
			work.operations += value;

			continue;
		}

		// A turn follows the handlers that asked for it.
		handlers += value;
		work.all += value;
		work.longest = Math.max(work.longest, handlers);

		if (kind === "turn:") handlers = 0;
	}

	return work;
}

async function take(port: number, step: string) {
	const test = spawn("nsh", ["test", `--attach=${port}`], { stdio: ["pipe", "ignore", "pipe"] });
	let errors = "";

	test.stderr.on("data", (data) => (errors += data));
	test.stdin.end(step);

	const code = await new Promise((resolve) => test.on("exit", resolve));

	if (code !== 0) throw new Error(`${step} failed:\n${errors}`);
}

async function runRound(): Promise<Work[]> {
	const port = 9100 + Math.floor(Math.random() * 800);
	const target = ["--target", "macos", "--headless", "--release", "--trace", "--port", String(port)];
	const application = spawn("nsh", ["run", ENTRY, ...target], { stdio: ["ignore", "pipe", "pipe"] });
	const work: Work[] = [];
	let trace = "";

	for (const stream of [application.stdout, application.stderr]) stream.on("data", (data) => (trace += data));

	try {
		while (!trace.includes("first frame:")) {
			if (application.exitCode !== null) throw new Error(trace);

			await sleep(200);
		}

		await sleep(2000);

		for (const step of Object.values(STEPS)) {
			trace = "";
			await take(port, step);
			await sleep(200);
			work.push(readWork(trace));
		}
	} finally {
		application.kill();
	}

	return work;
}

function at(values: number[], share: number): number {
	const sorted = [...values].sort((first, second) => first - second);

	return sorted[Math.max(0, Math.ceil(sorted.length * share) - 1)] ?? 0;
}

const rounds: Work[][] = [];

for (let count = Number(process.argv[2] ?? 1); count > 0; count -= 1) rounds.push(await runRound());

const describe = (values: number[]) => [0.5, 0.95].map((share) => (at(values, share) / 1000).toFixed(1).padStart(9));
const write = (cells: string[]) => process.stdout.write(`${cells.join("")}\n`);

write([
	"step".padEnd(34),
	"all ms".padStart(9),
	"p95".padStart(9),
	"longest".padStart(9),
	"p95".padStart(9),
	"operations",
]);

for (const [index, name] of Object.keys(STEPS).entries()) {
	const work = rounds.flatMap((round) => round[index] ?? []);
	const operations = at(
		work.map((step) => step.operations),
		0.5,
	);

	write([
		name.padEnd(34),
		...describe(work.map((step) => step.all)),
		...describe(work.map((step) => step.longest)),
		String(operations).padStart(12),
	]);
}
