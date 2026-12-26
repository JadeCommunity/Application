#!/usr/bin/env python3
"""Reads the log of measure.test.tsx, and writes what each part of it cost as a table in Markdown.

    read-measures.py <log>

A reading of NSH comes once a second (nsh-platform-ios/src/fps.rs): the time of the main thread for each frame that showed, and
the gaps between frames while something moves. Values with several numbers are the mean, the median, p95 and the longest.
"""

import re
import sys


def numbers(line: str, name: str) -> list[float]:
    found = re.search(rf" {name} ([\d.]+)/([\d.]+)/([\d.]+)/([\d.]+)", line)

    return [float(value) for value in found.groups()] if found else [0, 0, 0, 0]


def number(line: str, pattern: str) -> float:
    found = re.search(pattern, line)

    return float(found.group(1)) if found else 0


RATE = r"fps (\d+)/"
PROCESSOR = r"cpu (\d+)%"
MEMORY = r"mem ([\d.]+) MB"

parts: list[tuple[str, list[str]]] = []
others: list[str] = []

with open(sys.argv[1], errors="replace") as log:
    for line in log:
        if found := re.search(r"MARK (.+)", line):
            parts.append((found.group(1).strip(), []))
        elif "nsh::fps fps" in line and parts:
            parts[-1][1].append(line)
        elif found := re.search(r"(TIME|WROTE) .+", line):
            others.append(found.group(0))

print("| Part | Seconds | Frames a second, most | Frame p95 | Frame longest | Script p95 | Script longest | Processor | Memory |")
print("| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |")

for name, lines in parts:
    if not lines:
        continue

    frames = [numbers(line, "frame") for line in lines]
    scripts = [numbers(line, "js") for line in lines]
    rate = re.search(r"fps \d+/(\d+)", lines[0])
    cells = [
        name,
        str(len(lines)),
        f"{max(number(line, RATE) for line in lines):.0f} of {rate.group(1) if rate else '?'}",
        f"{max(frame[2] for frame in frames):.1f} ms",
        f"{max(frame[3] for frame in frames):.1f} ms",
        f"{max(script[2] for script in scripts):.1f} ms",
        f"{max(script[3] for script in scripts):.1f} ms",
        f"{sum(number(line, PROCESSOR) for line in lines) / len(lines):.0f}%",
        f"{number(lines[-1], MEMORY):.0f} MB",
    ]
    print("| " + " | ".join(cells) + " |")

print()
print("\n".join(others))
