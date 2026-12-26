{ config, lib, pkgs, ... }:
let
  # The Jade workspace imports this file without the devenv.yaml beside it, so without the profiles and modules of the
  # Nix repository. What needs them, and what the workspace must not run, applies only in this repository.
  isRepository = config.devenv.root == toString ./.;

  # Git keeps a file in the place of the folder .git in a worktree.
  isWorktree = builtins.pathExists ./.git && builtins.readFileType ./.git == "regular";

  # nsh check succeeds with warnings, such as a text that one language of locales/ lacks. Here a warning fails the check:
  # the first run shows what it found, and the second counts the warnings.
  checkApplication = pkgs.writeShellScript "check-application" ''
    nsh check || exit
    nsh check --format json 2> /dev/null | ${lib.getExe pkgs.jq} --exit-status '.warnings == 0' > /dev/null && exit
    echo "The warnings of nsh check fail this check." >&2
    exit 1
  '';

  # nsh test passes when an effect writes a signal, and NSH only warns of it. The graph then runs again from inside a run,
  # so the warning fails the check here.
  testApplication = pkgs.writeShellScript "test-application" ''
    log="$(mktemp)"
    trap 'rm -f "$log"' EXIT
    # nsh writes to standard error, which devenv shows while a task runs.
    nsh test "$@" 2>&1 | tee "$log" >&2
    status="''${PIPESTATUS[0]}"
    if grep --quiet "a signal was written in an effect" "$log"; then
      echo "An effect writes a signal. Use computed or linkedSignal, or write it where the event happens." >&2
      exit 1
    fi
    exit "$status"
  '';

  # application/ imports the packages from their dist/, and the build writes application/theme.json, so it runs before a
  # check, and before the hook of nsh check, which runs outside the shell. nsh check builds the Rust of application/ext/.
  buildAndCheckApplication = pkgs.writeShellScript "build-and-check-application" ''
    export PATH="${lib.makeBinPath [ config.languages.javascript.bun.package config.languages.javascript.package config.languages.rust.toolchainPackage config.nsh.package ]}:$PATH"
    bun run build || exit
    exec ${checkApplication}
  '';

  # The folder of Host at the revision that Cargo.toml pins, which Cargo fetched whole for jade-host. Its programs are
  # built from there, so they always match jade-protocol.
  findHost = ''
    host="$(cargo metadata --locked --format-version 1 | ${lib.getExe pkgs.jq} --raw-output '.packages[] | select(.name == "jade-host").manifest_path | rtrimstr("/crates/jade-host/Cargo.toml")')"

    # Cargo takes what it downloaded as never changing. Two revisions of Host have the same names in one target directory, so
    # after a change of the revision it would link the old libraries.
    prepare_target() {
      if [ "$(cat "$1/host-revision" 2>/dev/null)" != "$host" ]; then
        rm -rf "$1"
        mkdir -p "$1"
        printf '%s\n' "$host" > "$1/host-revision"
      fi
    }

    # Builds the jade program in a target directory. Its build embeds the runner of the plugins in JavaScript, so that comes
    # first, as in host:runner. It downloads the default plugins by itself, once for each release of Plugins. The other
    # parameters are for Cargo, such as --release.
    build_host() {
      host_target="$1"
      shift
      prepare_target "$host_target"
      cargo build "$@" --locked --manifest-path "$host/Cargo.toml" --target-dir "$host_target" --target wasm32-wasip2 --package jade-runner
      cargo build "$@" --locked --manifest-path "$host/Cargo.toml" --target-dir "$host_target" --package jade
    }
  '';

  # A C compiler for wasm32-wasip2, in the layout of the WASI SDK, where rquickjs-sys looks for one to compile QuickJS for
  # jade-runner. devenv.nix of Host has the same, and says why the headers are those of wasip1.
  wasiCompiler = pkgs.runCommand "wasi-compiler" { } ''
    mkdir -p $out/bin $out/share/wasi-sysroot/include
    ln -s ${lib.getExe' pkgs.llvmPackages.clang-unwrapped "clang"} $out/bin/clang
    ln -s ${lib.getExe' pkgs.llvmPackages.llvm "llvm-ar"} $out/bin/ar
    ln -s ${pkgs.pkgsCross.wasi32.wasilibc.dev}/include/wasm32-wasip1 $out/share/wasi-sysroot/include/wasm32-wasip2
  '';
in
{
  # Every check that a commit needs. toString keeps the path of this checkout, so the tasks also run when the Jade
  # workspace imports this file.
  tasks."application:build".exec = "bun run build";
  tasks."application:build".cwd = toString ./.;

  tasks."application:format".exec = "node_modules/.bin/oxfmt --check .";
  tasks."application:format".cwd = toString ./.;

  tasks."application:lint".exec = "node_modules/.bin/oxlint --deny-warnings";
  tasks."application:lint".cwd = toString ./.;
  # oxlint checks types too, and nsh check writes the types of NSH and of the keys of locales/.
  tasks."application:lint".after = [ "application:check" ];

  tasks."application:check".exec = "${checkApplication}";
  tasks."application:check".cwd = toString ./.;
  tasks."application:check".after = [ "application:build" ];

  # The tests that open no window. application/test/window.test.tsx writes captures of the real one, with --target macos
  # --headless. Four files run at a time, because the other checks run beside this one, and a step that waits too long for
  # the processor fails its test.
  tasks."application:test".exec = ''
    shopt -s extglob
    ${testApplication} --jobs 4 application/test/!(window).test.tsx application/test/!(host)/*.test.ts?(x) application/test/host/{application,texts}.test.ts?(x)
  '';
  tasks."application:test".cwd = toString ./.;
  tasks."application:test".after = [ "application:build" ];

  tasks."application:packages-check".exec = "bun run check";
  tasks."application:packages-check".cwd = toString ./.;
  tasks."application:packages-check".after = [ "application:build" ];

  tasks."application:packages-test".exec = "bun run test";
  tasks."application:packages-test".cwd = toString ./.;
  tasks."application:packages-test".after = [ "application:build" ];

  # The Rust of the application, in application/ext/.
  tasks."application:rust-format".exec = "cargo fmt --check";
  tasks."application:rust-format".cwd = toString ./.;

  tasks."application:rust-lint".exec = "cargo gc clippy --workspace --all-targets -- -D warnings";
  tasks."application:rust-lint".cwd = toString ./.;

  tasks."application:rust-test".exec = "cargo gc test --workspace";
  tasks."application:rust-test".cwd = toString ./.;
  tasks."application:rust-test".after = [ "application:scripted-host" ];

  # The condition is around the whole set, because a variable without a value fails every shell, as in the Jade workspace.
  env = lib.mkIf isRepository {
    # The jade program that the application starts when no host runs, which application:host builds in this checkout.
    # devenv.local.nix or the environment can name another, such as one from a checkout of Host.
    JADE_HOST_PROGRAM = lib.mkDefault "${toString ./.}/target/host/debug/jade";

    # The application connects to the host that runs on the state directory, whoever started it. The default one belongs
    # to the installed application, with the sessions of the person (D-0146). The main checkout has one that lasts, which
    # jade-client takes by itself too. A worktree has one for itself, so that neither meets the host of the other.
    JADE_STATE_DIRECTORY = lib.mkDefault (
      if isWorktree then "${config.devenv.runtime}/jade" else "${builtins.getEnv "HOME"}/.local/state/jade-development"
    );

    # Without it, the build of jade-runner downloads the WASI SDK, about 110 MB, for each target directory (T-0098). The
    # Jade workspace has the one of Host.
    WASI_SDK = "${wasiCompiler}";
  };

  # Builds that program.
  tasks."application:host".exec = ''
    ${findHost}
    build_host target/host
  '';
  tasks."application:host".cwd = toString ./.;

  # Installs the stable copy of Jade in ~/Applications: the application of the commit that is checked out, with its host
  # in it (D-0146). README.md says how it is used. With --input trial=<folder>, it installs another application there,
  # with a state directory of its own, and touches nothing of the person.
  tasks."application:install" = lib.mkIf pkgs.stdenv.hostPlatform.isDarwin {
    exec = ''
      set -o nounset -o pipefail

      trial="$(${lib.getExe pkgs.jq} --raw-output '.trial // empty' <<< "''${DEVENV_TASK_INPUT:-null}")"
      commit="$(git rev-parse HEAD)"
      short_commit="$(git rev-parse --short HEAD)"
      commit_count="$(git rev-list --count HEAD)"

      if [ -n "$trial" ]; then
        name="Jade Trial"
        identifier="community.jade.application.trial"
        mkdir -p "$trial"
        folder="$(cd "$trial" && pwd)"
        state_directory="$folder/state"
      else
        name="Jade"
        identifier="community.jade.application"
        folder="$HOME/Applications"
        state_directory="$HOME/.local/state/jade"

        if ! git merge-base --is-ancestor "$commit" origin/main; then
          echo "The commit $short_commit is not on main, and Jade is installed from main only. To try it, install it beside Jade: --input trial=<folder>" >&2
          exit 1
        fi
      fi

      application="$folder/$name.app"

      if [ -n "$(git status --porcelain)" ]; then
        echo "The changes of this checkout that are not committed stay out of $name."
      fi

      # With a certificate that stays, each install is the same application to macOS, which then keeps its permissions.
      signer="$(bun application/scripts/signing/index.ts find)" || exit 1

      sign() {
        if ! /usr/bin/codesign --force --timestamp=none --sign "''${signer:--}" \
          ''${JADE_SIGNING_KEYCHAIN:+--keychain "$JADE_SIGNING_KEYCHAIN"} "$@"; then
          echo "$name was not signed, so nothing was installed. See if the keychain with the certificate is unlocked." >&2
          exit 1
        fi
      }

      # An application of the same commit is made again when the certificate came after it.
      has_signature() {
        [ -z "$signer" ] || /usr/bin/codesign --verify -R="certificate leaf = H\"$signer\"" "$application" 2> /dev/null
      }

      if has_signature && [ "$(/usr/bin/plutil -extract JadeCommit raw -o - "$application/Contents/Info.plist" 2> /dev/null)" = "$commit" ]; then
        echo "$name is at the commit $short_commit already."
      else
        # The build has only what the commit has. It is in target/, so that Cargo finds the configuration of this checkout.
        # Git writes the files that differ from the last build, and Cargo builds what depends on them.
        build="$PWD/target/install"
        rm -rf "$build/package"
        mkdir -p "$build/checkout"
        GIT_INDEX_FILE="$build/index" git --work-tree="$build/checkout" read-tree --reset -u "$commit"

        (
          cd "$build/checkout"
          ${findHost}
          bun install --frozen-lockfile
          bun run build
          build_host "$build/host" --release

          # Only the installed copy of the person claims the links with jade://.
          ${lib.getExe pkgs.jq} \
            --arg name "$name" --arg identifier "$identifier" --arg commit "$commit" --arg short_commit "$short_commit" \
            --argjson build "$commit_count" --arg trial "$trial" '
              .name = $name | .id = $identifier | .version += "+" + $short_commit | .build = $build
              | .macos.infoPlist.JadeCommit = $commit
              | if $trial == "" then . else del(.schemes) end
            ' nsh.json > nsh.json.new
          mv nsh.json.new nsh.json

          CARGO_TARGET_DIR="$build/application" nsh package --target macos --out "$build/package"
        )

        built="$build/package/$name.app"
        mkdir -p "$built/Contents/Helpers"
        cp "$build/host/release/jade" "$built/Contents/Helpers/jade"

        if [ -n "$trial" ]; then
          echo "$state_directory" > "$built/Contents/Resources/state-directory"
        fi

        # The linker of devenv takes libiconv from the Nix store, where a garbage collection can remove it. macOS has it too.
        for program in "$built"/Contents/MacOS/* "$built/Contents/Helpers/jade"; do
          for library in $(otool -L "$program" | grep -o '/nix/store/[^ ]*/libiconv\.2\.dylib'); do
            install_name_tool -change "$library" /usr/lib/libiconv.2.dylib "$program"
          done

          if otool -L "$program" | grep /nix/store; then
            echo "$program needs these libraries of the Nix store, so it would stop working once Nix removes them." >&2
            exit 1
          fi
        done

        # What is inside is signed first, because the signature of the application covers it.
        sign --identifier "$identifier.host" "$built/Contents/Helpers/jade"
        sign "$built"

        if [ -n "$signer" ]; then
          echo "$name is signed with the certificate of this Mac, so macOS keeps its permissions from one install to the next."
        else
          echo "$name is signed without a certificate, so macOS can ask for its permissions again. To make one, once: devenv tasks run application:signing-identity"
        fi
      fi

      bun application/scripts/install/index.ts "$application" "$state_directory" "''${built:-}"
    '';
    cwd = toString ./.;
    showOutput = true;
  };

  # Makes the certificate that application:install signs with, once, in the login keychain of the person (T-0197).
  tasks."application:signing-identity" = lib.mkIf pkgs.stdenv.hostPlatform.isDarwin {
    exec = "bun application/scripts/signing/index.ts create";
    cwd = toString ./.;
    showOutput = true;
  };

  # Builds the host of the tests, with the scripted plugin and the scripted agent of Host.
  tasks."application:scripted-host".exec = ''
    ${findHost}
    prepare_target target/scripted
    cargo build --locked --manifest-path "$host/test-plugins/scripted/Cargo.toml" --target-dir target/scripted --target wasm32-wasip2
    cargo build --locked --manifest-path "$host/test-plugins/scripted-agent/Cargo.toml" --target-dir target/scripted
    cargo gc build --locked --package jade-client --example scripted_host
  '';
  tasks."application:scripted-host".cwd = toString ./.;

  # The bridge of jade-client in the engine that runs the application, against a real host with a state directory of its
  # own: first the scripted one, and then a program that ends at once. The hosts end when their folder goes.
  tasks."application:host-test".exec = ''
    folder="$(mktemp -d /tmp/jaXXXXXX)"
    trap 'rm -rf "$folder"' EXIT
    printf '#!/bin/sh\necho "the host is broken" >&2\nsleep 1\nexit 1\n' > "$folder/broken-host"
    chmod +x "$folder/broken-host"

    JADE_STATE_DIRECTORY="$folder/scripted" JADE_HOST_PROGRAM="$PWD/target/debug/examples/scripted_host" ${testApplication} application/test/host/connection.test.tsx
    JADE_STATE_DIRECTORY="$folder/requests" JADE_HOST_PROGRAM="$PWD/target/debug/examples/scripted_host" ${testApplication} application/test/host/requests.test.tsx
    JADE_STATE_DIRECTORY="$folder/lists" JADE_HOST_PROGRAM="$PWD/target/debug/examples/scripted_host" ${testApplication} application/test/host/lists.test.tsx
    JADE_STATE_DIRECTORY="$folder/open-session" JADE_HOST_PROGRAM="$PWD/target/debug/examples/scripted_host" ${testApplication} application/test/host/open-session.test.tsx
    JADE_STATE_DIRECTORY="$folder/application" JADE_HOST_PROGRAM="$PWD/target/debug/examples/scripted_host" ${testApplication} application/test/host/main.test.tsx
    JADE_STATE_DIRECTORY="$folder/conversation" JADE_HOST_PROGRAM="$PWD/target/debug/examples/scripted_host" ${testApplication} application/test/host/conversation.test.tsx
    JADE_STATE_DIRECTORY="$folder/drafts" JADE_HOST_PROGRAM="$PWD/target/debug/examples/scripted_host" ${testApplication} application/test/host/drafts.test.tsx
    JADE_STATE_DIRECTORY="$folder/started" JADE_HOST_PROGRAM="$PWD/target/debug/examples/scripted_host" ${testApplication} application/test/host/started.test.tsx
    JADE_STATE_DIRECTORY="$folder/crash" JADE_HOST_PROGRAM="$PWD/target/debug/examples/scripted_host" ${testApplication} application/test/host/crash.test.tsx
    JADE_STATE_DIRECTORY="$folder/broken" JADE_HOST_PROGRAM="$folder/broken-host" ${testApplication} application/test/host/no-host.test.tsx
    JADE_STATE_DIRECTORY="$folder/none" JADE_HOST_PROGRAM="$folder/no-program" ${testApplication} application/test/host/no-program.test.tsx
  '';
  tasks."application:host-test".cwd = toString ./.;
  tasks."application:host-test".after = [ "application:scripted-host" "application:build" ];

  # The plugins of Host are WebAssembly components.
  languages.rust.targets = [ "wasm32-wasip2" ];

  # A new worktree has no dist/ and no application/theme.json yet, and a pull can leave old ones, so a shell builds them
  # when one is missing or older than its sources. The default themes come with bun.lock.
  tasks."application:prepare" = lib.mkIf isRepository {
    exec = "bun run build";
    status = ''test -f application/theme.json && test -z "$(find application/scripts application/src/themes/theme.ts packages/icons/src packages/icons/scripts packages/icons/package.json packages/icons/tsdown.config.ts bun.lock -newer packages/icons/dist/index.js 2>&1 | head -n 1)"'';
    after = [ "javascript:install" ];
    before = [ "devenv:enterShell" ];
  };

  # The type check reads the whole application, so it takes no file names. The workspace is not a Git repository and
  # takes no hooks from here.
  git-hooks.hooks = lib.mkIf isRepository {
    nsh-check.enable = true;
    nsh-check.name = "nsh check";
    nsh-check.entry = "${buildAndCheckApplication}";
    nsh-check.files = "\\.(ts|tsx|rs)$|^nsh\\.json$|^Cargo\\.lock$|^bun\\.lock$|^locales/";
    nsh-check.pass_filenames = false;
  };

  # The skills of this repository, only in its checkouts: the Jade workspace imports this file too.
  pi.skills = lib.mkIf isRepository {
    application-nsh = ./skills/application-nsh;
    application-tasks = ./skills/application-tasks;
    verify-application = ./skills/verify-application;
  };

  # The documentation of NSH through its MCP server, which needs no account (https://nsh.dev/docs/mcp.md). It is outside
  # the guard above so that the Jade workspace, which imports this file, gets the server too.
  pi.mcpServers.nsh.url = "https://mcp.nsh.dev";
  pi.mcpServers.nsh.description = "The documentation of NSH, the framework of the Jade application: elements, modules and guides.";

  # The application links against the SDK of macOS 26 or later, so that macOS draws its window in the current style
  # (D-0109). The minimum macOS stays the 14.0 of nixpkgs, which is also the oldest that NSH runs on. It is a default
  # because the Jade workspace imports this file beside Host's, which sets the same SDK.
  apple.sdk = lib.mkIf pkgs.stdenv.hostPlatform.isDarwin (lib.mkDefault pkgs.apple-sdk_27);
}
