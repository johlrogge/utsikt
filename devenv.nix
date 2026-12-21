{ pkgs, inputs, ... }:

{
  packages = [
    inputs.claude-code-nix.packages.${pkgs.stdenv.hostPlatform.system}.default
    pkgs.socat # Claude Code sandboxing
    pkgs.git
    pkgs.gitflow
    pkgs.just
    pkgs.deno # type check, tests, format and lint
    pkgs.esbuild # what the projects that use utsikt compile it with, per file
  ];

  # Ludwig as it was last built in its own repo, until it is a package of its own.
  scripts.ludwig.exec = ''
    exec "$HOME/projects/ludwig/target/debug/ludwig" "$@"
  '';
}
