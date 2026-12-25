#!/usr/bin/env bash
# Builds the harness of the variants at the commit that is checked out, as an application of its own that the owner opens
# without a terminal: "Jade Agentes" in ~/jade-agents, or in the folder that is given. Run it from the root of the
# checkout, in its shell. It has no host, no tray, no notification, no login item and no links, and touches nothing of Jade.
set -o errexit -o nounset -o pipefail

name="Jade Agentes"
identifier="community.jade.agents"
folder="${1:-$HOME/jade-agents}"
commit="$(git rev-parse HEAD)"
build="$PWD/target/variants"

rm -rf "$build/package"
mkdir -p "$build/checkout" "$folder"
GIT_INDEX_FILE="$build/index" git --work-tree="$build/checkout" read-tree --reset -u "$commit"

(
	cd "$build/checkout"
	bun install --frozen-lockfile
	bun run build

	jq --arg name "$name" --arg identifier "$identifier" --arg commit "$commit" '
		.name = $name
		| .id = $identifier
		| .entry = "application/test/variants/window.tsx"
		| .application.quitMode = "lastWindowClosed"
		| .macos.infoPlist.JadeCommit = $commit
		| del(.schemes, .capabilities.notifications, .capabilities.picker, .capabilities.process.env)
	' nsh.json > nsh.json.new
	mv nsh.json.new nsh.json

	CARGO_TARGET_DIR="$build/application" nsh package --target macos --out "$build/package"
)

built="$build/package/$name.app"

# The linker of devenv takes libiconv from the Nix store, where a garbage collection can remove it. macOS has it too.
for program in "$built"/Contents/MacOS/*; do
	while read -r library; do
		install_name_tool -change "$library" /usr/lib/libiconv.2.dylib "$program"
	done < <(otool -L "$program" | grep -o '/nix/store/[^ ]*/libiconv\.2\.dylib' || true)

	if otool -L "$program" | grep /nix/store; then
		echo "$program needs these libraries of the Nix store, so it would stop working once Nix removes them." >&2
		exit 1
	fi
done

/usr/bin/codesign --force --sign - --identifier "$identifier" "$built"
rm -rf "${folder:?}/$name.app"
mv "$built" "$folder/"
echo "$name is in $folder."
