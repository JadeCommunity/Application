{ lib, pkgs, ... }:
let
  # The nsh command of Native Shell, from the archives of its release. Each archive holds the CLI and the runtime of its
  # own platform. nixpkgs has another program with this name. The nsh crates that ext/ will hold keep the same version.
  nshVersion = "0.10.1";
  nshArchives = {
    aarch64-darwin.name = "nsh-macos-arm64";
    aarch64-darwin.hash = "sha256:cc5d47a2b914517ccf87d1077562daf8c4f1849ae2bd5a885290642f1aa50678";
    x86_64-darwin.name = "nsh-macos-x86_64";
    x86_64-darwin.hash = "sha256:c30785be36c32b79ab788fd0aa60a2b316a4bb188a43daf3311490b36f7835e3";
    aarch64-linux.name = "nsh-linux-arm64";
    aarch64-linux.hash = "sha256:5930aa77a4ad1d809f06dabf4dafd65f474e6ac0e751d51923c14e68a4e3acbf";
    x86_64-linux.name = "nsh-linux-x86_64";
    x86_64-linux.hash = "sha256:2db39dbf996459f477d34d7ab95e730ec4af1902965fd0b6cb9ea34bc1a18ed6";
  };
  nshArchive = nshArchives.${pkgs.stdenv.hostPlatform.system};
  nsh = pkgs.stdenvNoCC.mkDerivation {
    pname = "nsh";
    version = nshVersion;
    src = pkgs.fetchurl {
      url = "https://github.com/longbridge/nsh/releases/download/v${nshVersion}/${nshArchive.name}.tar.gz";
      hash = nshArchive.hash;
    };
    # The runtimes are signed ad hoc, and changing them breaks the signature.
    dontFixup = true;
    installPhase = ''
      mkdir -p $out
      cp -R . $out/
    '';
  };
in
{
  packages = [ nsh ];

  # The application links against the SDK of macOS 26 or later, so that macOS draws its window in the current style
  # (D-0109). The minimum macOS stays the 14.0 of nixpkgs, which is also the oldest that NSH runs on. It is a default
  # because the Jade workspace imports this file beside Host's, which sets the same SDK.
  apple.sdk = lib.mkIf pkgs.stdenv.hostPlatform.isDarwin (lib.mkDefault pkgs.apple-sdk_27);
}
