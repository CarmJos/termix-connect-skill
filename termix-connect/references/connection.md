# Connection and scripting

The guard and npm CLI require Node.js 22.12+. CLI 1.4.0 targets Termix server 2.9+. Install with `npm install -g @termix-ssh/cli`. `termix --version` checks the local binary. `termix version` also contacts the server. [Installation](https://docs.termix.site/cli/installation/) · [Compatibility](https://docs.termix.site/cli/)

## Authentication and TLS

Have the operator run `termix login --url https://termix.example.com` in their terminal with their trusted URL. Use `--sso [name]` for browser sign-in. The CLI also accepts a username, password via stdin and a two-factor code. Keep secrets out of chat, arguments, request files and logs. For automation, provide matching `TERMIX_URL` and `TERMIX_API_KEY` via the operator's secret manager. `termix logout` clears the saved session. [Authentication](https://docs.termix.site/cli/authentication/)

CLI flags override environment variables, which override saved settings. Keep TLS verification enabled. Use `TERMIX_CA_FILE` for a private CA and `TERMIX_REQUEST_TIMEOUT_MS` for timeouts. Resolve endpoint, credential or CA mismatches before authenticated requests. [Configuration](https://docs.termix.site/cli/configuration/)

## Target and output

After mode selection, use only the needed `termix --json` queries. Use `whoami` for the account, `hosts list --folder staging` to find an ID, `hosts get 17` for its SSH identity, and `plugins list` for enabled features. Choosing Single can authorize the first query if the question disclosed its command, purpose and one-time consent. Verify SSH fingerprint warnings independently. [Host inventory](hosts.md)

`--json` selects structured output, `--no-json` tables, `-q` IDs on supported listings, and `--no-color` plain output. `hosts list` nests rows under `hosts`. `files cat` and `docker logs` write content even in JSON mode. Keep stderr separate. [Scripting](https://docs.termix.site/cli/scripting/)

Exit codes include 2 (usage), 3 (authentication), 4 (permission), 5 (missing object), 6 (connectivity), 7 (locked data), 8 (missing plugin), 9 (pending approval) and 10 (mixed results). `exec` returns the program's status or 255 on CLI/API failure. Guard validation errors appear on stderr before dispatch. [Exit codes](https://docs.termix.site/cli/scripting/#exit-codes)
