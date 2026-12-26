#!/bin/bash
# nsh-ios.sh <argument of nsh>...: runs nsh with its runtime for iOS, from the root of the checkout.
#
# It has the environment of Xcode. The shell of devenv names the SDK of macOS from the Nix store in SDKROOT, DEVELOPER_DIR and the
# variables of its compiler, and nothing for iOS compiles with those.
set -o errexit -o nounset -o pipefail

if [ ! -e .devenv/ios-1/bin/nsh ]; then
	nix build --impure --file application/test/phone/tools.nix rust nsh --out-link .devenv/ios
fi

exec /usr/bin/env -i \
	HOME="$HOME" USER="$USER" LOGNAME="$USER" TMPDIR="${TMPDIR:-/tmp}" TERM="${TERM:-dumb}" LANG=en_US.UTF-8 \
	CARGO_TARGET_DIR="$PWD/target/ios" \
	PATH="$PWD/.devenv/ios/bin:$PWD/.devenv/ios-1/bin:/usr/bin:/bin:/usr/sbin:/sbin" \
	/usr/bin/nice -n 15 "$PWD/.devenv/ios-1/bin/nsh" "$@"
