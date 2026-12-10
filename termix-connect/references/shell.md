# Remote commands and interactive terminals

## One command on a registered host

Use the guard's `uptime`, `disk-usage`, `service-status` or `service-restart` action when it matches the request. For a fixed custom maintenance command on a verified host, use `--action custom --command-file <UTF-8-file> --purpose <description>`. Show all lines of the payload and use the preview/run procedure for the selected mode. The guard passes the command as one argument to `termix exec`. Both a saved login and an API key can authenticate this operation. [Guard examples](modes.md) · [Official execution guide](https://docs.termix.site/cli/commands/exec-and-ssh/#termix-exec)

The CLI runs through the Snippets plugin. It creates a temporary snippet and attempts to remove it after use. Keep credentials out of the payload. Record a cleanup warning if one appears. Preserve the command's exit code and output. Exit 255 can signal a CLI or API failure. If a connection drops after dispatch, check the requested state before retrying. [CLI implementation](https://github.com/Termix-SSH/CLI/blob/v1.4.0/src/commands/exec.ts)

## Operator's terminal

For an interactive shell, direct the operator to `termix ssh <hostId>` in their terminal using a saved interactive login. The CLI offers an initial working directory (`--path`), a named tmux session (`--tmux`) and an initial command (`--command`). Input, passphrases, and verification codes belong in that terminal. Hosts requiring a browser-based SSH sign-in use the Termix web app.

SSH uses the terminal plugin and a session token. On a first connection, have the operator verify the host fingerprint. The CLI also documents `--trust-host-key` for first-use trust. A changed fingerprint needs separate verification. Keep the interactive session under operator control. For a finite agent task, return to the guarded single-host workflow above. [Official SSH guide](https://docs.termix.site/cli/commands/exec-and-ssh/#termix-ssh)
