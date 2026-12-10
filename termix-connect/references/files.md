# Files and SFTP

Requires the File Manager plugin and SFTP on the registered host. Use the [guard](modes.md) with `--action files --request-file <path>`. Supply one UTF-8 JSON object, e.g. `{"op":"get","remote":"/srv/report.csv","local":"/work/reports/report.csv"}`. Use an absolute POSIX `remote` path without `.` or `..` components. The guard adds the verified host ID. Only `ls` accepts the remote root. [Official file commands](https://docs.termix.site/cli/commands/files/)

| `op` | Fields besides `op`, `remote` | Behavior |
| --- | --- | --- |
| `ls` | — | List immediate entries and metadata. |
| `cat` | — | Display up to 64 KiB of UTF-8 text as a JSON string. The guard rejects unsafe control characters. Use `get` for binary, sensitive or larger files. |
| `get` | Optional `local` | Save to a new filename in an existing directory. An omitted path or directory uses the remote basename. |
| `put` | Required `local` | Upload a regular file. Existing remote content may be overwritten. |
| `mkdir` | — | Create one directory under an existing parent. |
| `rm` | Optional booleans `trash`, `recursive` | Set `trash:true` to move to trash, `recursive:true` for a directory. Default removal is permanent. |

Only listing is routine. Other requests need individual approval or exact enrollment via `full-access --files-request <path>`. Review the affected tree and recovery options before removal. A failed trash request requires fresh consent for permanent deletion.

Use trusted local disk for request, transfer and temporary files. Resolve the operator's requested local path to an absolute path before changing directories. On Windows use a local drive or ordinary relative path, avoiding network drives, UNC/device paths, drive-relative paths, junctions and symlinks.

Report both user paths and actual staged CLI arguments. For uploads show the preview's byte count and SHA-256. The guard uploads a matching snapshot and publishes downloads only after success, preserving any existing destination. CLI v1.4.0 buffers binary transfers in memory. [Official implementation](https://github.com/Termix-SSH/CLI/blob/v1.4.0/src/commands/files.ts)

The operator handles authentication prompts in their terminal and browser sign-in in the web app. Use the File Manager UI for rename, cross-host copy, permissions or trash recovery. [File Manager guide](https://docs.termix.site/plugins/file-manager/)
