#!/usr/bin/env bash
# read-answers.sh [<port>]: fails when iOS keeps an answer to a request, or what it allows, from VoiceOver.
#
# It makes a simulator of its own, opens the sessions of application/test/sessions/levels.tsx in it, reads the tree that
# VoiceOver reads (Reader.swift) and removes the simulator. It needs Xcode with a runtime of iOS, and about 7 GB in target/ios.
set -o errexit -o nounset -o pipefail

cd "$(dirname "$0")/../../../.."
phone=skills/verify-application/scripts/phone
port="${1:-8960}"
work="$(mktemp -d)"
server=""
device=""

finish() {
	[ -z "$server" ] || kill -INT "$server" 2>/dev/null || true
	[ -z "$device" ] || { xcrun simctl shutdown "$device"; xcrun simctl delete "$device"; } 2>/dev/null || true
	rm -rf "$work"
}
trap finish EXIT

runtime="$(xcrun simctl list runtimes --json | /usr/bin/python3 -c '
import json, sys
print([runtime["identifier"] for runtime in json.load(sys.stdin)["runtimes"] if runtime["isAvailable"] and runtime["platform"] == "iOS"][-1])')"
device="$(xcrun simctl create "Jade reader" com.apple.CoreSimulator.SimDeviceType.iPhone-15-Pro "$runtime")"
xcrun simctl bootstatus "$device" -b > /dev/null

"$phone/nsh.sh" run application/test/sessions/levels.tsx --target ios --device "$device" --port "$port" -v > "$work/server.log" 2>&1 &
server=$!

until grep --quiet "loading build" "$work/server.log"; do
	if ! kill -0 "$server" 2>/dev/null; then
		tail -20 "$work/server.log" >&2
		exit 1
	fi

	sleep 1
done

# Xcode takes the compiler and the SDK of the shell of devenv otherwise.
/usr/bin/env -i HOME="$HOME" USER="$USER" TMPDIR="${TMPDIR:-/tmp}" PATH=/usr/bin:/bin:/usr/sbin:/sbin \
	TEST_RUNNER_JADE_DEVELOPMENT_SERVER="ws://127.0.0.1:$port/ws" \
	/usr/bin/nice -n 15 xcodebuild test -project "$phone/Reader.xcodeproj" -scheme Reader -destination "id=$device" \
	-derivedDataPath "$work/derived" > "$work/test.log" 2>&1 || {
	grep -E "error:|^Test Case.*failed" "$work/test.log" >&2 || tail -30 "$work/test.log" >&2
	exit 1
}

grep -E "^Test Case.*passed" "$work/test.log"
