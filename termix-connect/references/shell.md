# Shell and terminals

## One command on a verified host

Use [guard](modes.md) action `uptime` or `disk-usage` for Unix diagnostics, or `service-status` / `service-restart` with `--resource <unit.service>` for systemd. For a fixed custom command use `--action custom --command-file <UTF-8-file> --purpose <description>`. Show every payload line before dispatch and keep credentials out of it.

`termix exec` accepts a saved login or API key. The CLI creates a temporary Snippets plugin entry and attempts cleanup. Report cleanup warnings and the remote exit status. Exit 255 can indicate a CLI/API failure. Check host state after a disconnect before retrying. [Execution guide](https://docs.termix.site/cli/commands/exec-and-ssh/#termix-exec) · [CLI implementation](https://github.com/Termix-SSH/CLI/blob/v1.4.0/src/commands/exec.ts)

## Interactive SSH

The operator runs `termix ssh <hostId>` in their terminal with a saved session token and the SSH Terminal plugin. Options include `--path`, `--tmux` and `--command`. Verify the host fingerprint before first-use trust (`--trust-host-key`), and separately verify a changed fingerprint. Handle passphrase and MFA prompts in that terminal, browser-based SSH sign-in in the web app. [Official SSH guide](https://docs.termix.site/cli/commands/exec-and-ssh/#termix-ssh)
