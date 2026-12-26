#!/bin/bash
# phone.sh <command>: puts Jade with sample data on a real iPhone, and measures it there. README.md beside it says how.
set -o errexit -o nounset -o pipefail

device="${JADE_PHONE:-iPhone de Carlos}"
identifier=community.jade.application.trial
evidence="${JADE_EVIDENCE:-/tmp/jade-evidence/T-0105/phone}"
package=target/ios/trial

cd "$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
mkdir -p "$evidence"

# The development certificate of the person, and the profile of their team that covers every identifier.
sign="$(security find-identity -v -p codesigning | sed -n 's/.*"\(Apple Development: .*\)"/\1/p' | head -n 1)"

find_profile() {
	local profile

	for profile in "$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"/*.mobileprovision; do
		if security cms -D -i "$profile" 2> /dev/null | grep -A 1 'application-identifier' | grep --quiet '\.\*<'; then
			printf '%s\n' "$profile"
			return
		fi
	done

	echo "No development profile for every identifier. Xcode makes one: Settings, Accounts, the team, Download Manual Profiles." >&2
	return 1
}

film() {
	xcrun devicectl device capture screen-record --device "$device" --duration "$1" --destination "$evidence/$2.mp4"
}

case "${1:-}" in
	check)
		xcrun devicectl device info details --device "$device" | grep -E 'Marketing Name|OS Version|Developer Mode|Transport Type|Pairing State' || true
		xcrun devicectl device info lockState --device "$device"
		;;

	package)
		rm -rf "$package"

		# NSH takes what a package has, such as why it adds to the photos, from the nsh.json whose entry it builds.
		cp nsh.json "$evidence/nsh.json"
		trap 'cp "$evidence/nsh.json" nsh.json' EXIT
		sed -i "" "s#application/src/main.tsx#application/test/phone/trial.tsx#" nsh.json

		application/test/phone/nsh-ios.sh package --target ios --name "Jade Trial" --id "$identifier" \
			--out "$package" --sign "$sign" --profile "$(find_profile)"
		;;

	install)
		[ -e "$package/Jade Trial.ipa" ] || "$0" package
		xcrun devicectl device install app --device "$device" "$package/Jade Trial.ipa"
		xcrun devicectl device process launch --device "$device" --terminate-existing "$identifier"
		;;

	film)
		film "${2:-30}" "${3:-film}"
		;;

	measure)
		film 200 measure > /dev/null 2>&1 &
		filming=$!
		trap 'kill -INT "$filming" 2> /dev/null || true' EXIT

		application/test/phone/nsh-ios.sh test application/test/phone/measure.test.tsx --target ios --device "$device" --release --fps -v \
			--sign "$sign" --profile "$(find_profile)" 2>&1 | tee "$evidence/measure.log" | grep -E 'MARK|TIME|✓|✗|error|warn'
		python3 application/test/phone/read-measures.py "$evidence/measure.log" | tee "$evidence/measure.md"
		;;

	trace)
		# Such as "Animation Hitches", "App Launch", "Power Profiler" or "Activity Monitor", while a finger uses the application.
		xcrun xctrace record --template "${2:-Animation Hitches}" --device "$device" --attach JadeTrial \
			--time-limit "${3:-30}s" --output "$evidence/$(date +%H%M%S).trace"
		;;

	remove)
		xcrun devicectl device uninstall app --device "$device" "$identifier"
		;;

	*)
		echo "phone.sh check | package | install | film [seconds] [name] | measure | trace [template] [seconds] | remove" >&2
		exit 1
		;;
esac
