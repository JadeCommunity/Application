# What building for iOS needs and the shell of this repository does not have: the Rust of the shell with the targets of iOS, and
# NSH with its runtime for iOS. nsh.sh builds it into .devenv/ios.
let
  lock = builtins.fromJSON (builtins.readFile ../../../../devenv.lock);
  fetch = name: builtins.fetchTree (removeAttrs lock.nodes.${name}.locked [ "dir" ]);
  pkgs = import (fetch "nixpkgs") {
    system = "aarch64-darwin";
    overlays = [ (import (fetch "rust-overlay")) ];
  };

  release = "https://github.com/longbridge/nsh/releases/download/v0.11.0";
in
{
  rust = pkgs.rust-bin.stable.latest.default.override {
    targets = [ "aarch64-apple-ios" "aarch64-apple-ios-sim" ];
  };

  nsh = pkgs.stdenvNoCC.mkDerivation {
    pname = "nsh-with-ios";
    version = "0.11.0";

    src = pkgs.fetchurl {
      url = "${release}/nsh-macos-arm64.tar.gz";
      hash = "sha256:0a226c02f5fed9f2259394f8aabd0ffb5bbdbdf226711ea4be429639ca91761c";
    };

    ios = pkgs.fetchurl {
      url = "${release}/nsh-ios-macos-arm64.tar.gz";
      hash = "sha256:01bc9ed8d70dab5c9995bec4702ecb0d301b63190078b755a181cd8c8c5fb7c2";
    };

    # The runtimes are signed, and changing them breaks the signature.
    dontFixup = true;
    installPhase = ''
      mkdir -p $out
      cp -R . $out/
      tar xzf $ios --strip-components=1 -C $out
    '';
  };
}
