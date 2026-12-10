# Host inventory and registration

Use the native `hosts` commands to read or change records in the selected Termix instance. For commands that run **on** a saved host, use the appropriate host-operation module and guard. Apply the task's authorization choice before querying inventory. Obtain approval for the exact instance-level change before modifying a record.

## Find the intended host

```shell
termix --json hosts list --folder staging --tag web
termix --json hosts get 17
termix --json status 17
```

`hosts` defaults to `hosts list`. List JSON contains `count` and `hosts`. The filters select an exact folder and tag. `hosts get` returns one record, including the numeric ID, SSH address, port, username and enabled features when present. Use these values to resolve the target. `status 17` gives the server's last host-status observation and its timestamp when available.

## Maintain inventory

| Operation | Inputs and outcome |
| --- | --- |
| `hosts update <id>` | For example, `termix hosts update 17 --name staging-web` renames a record. `--folder` changes its folder. `--tags web,staging` sets its tag list and can affect membership in tag-based fleets. Read back with `hosts get`. |
| `hosts delete <id>` | Resolve the numeric ID and show the record before approval. The CLI deletes the saved record immediately. Verify with a follow-up inventory lookup. |
| `hosts create` | Requires an SSH address, username and authentication method. Uses port 22 by default. A saved credential may be selected by ID. The CLI returns the new host ID. |
| `hosts enroll` | An API-key provisioning operation that requires `--ip`. The enrollment defaults include port 22 and terminal access. Use the returned ID to check the enrolled host. |
| `hosts export` / `hosts import` | Bulk migration of the instance's inventory. A normal export can include decrypted passwords and private keys. `export --share` asks the server to strip personal data, and `--output` writes to a chosen file. Review a shared export before distributing it. Import reads a JSON array or export document, accepts up to 100 hosts, and can replace existing records with `--overwrite`. |

For a metadata-only update, start the CLI process without inherited `TERMIX_HOST_PASSWORD` or `TERMIX_HOST_KEY_PASSWORD`. The CLI also reads these variables when building an update, even if the displayed command only changes the name. The CLI merges with the current record before saving. If a feature update fails partway, check the actual record and plugin configuration before another attempt.

For provisioning, credential binding, changes to SSH identity or access features, and bulk export/import, guide the operator to the appropriate subcommand in their own terminal. An operator can inspect its options with `termix hosts create --help`, for example. Keep exported data in the operator's custody. A changed identity must be resolved again before further remote operations. [Host commands](https://docs.termix.site/cli/commands/hosts/) · [Termix CLI 1.4.0 host implementation](https://github.com/Termix-SSH/CLI/blob/v1.4.0/src/commands/hosts.ts) · [Host fields and authentication](https://github.com/Termix-SSH/CLI/blob/v1.4.0/src/commands/host-fields.ts)
