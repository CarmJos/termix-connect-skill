# Host inventory

`hosts` operates on saved records in the selected instance. Run these native queries to resolve a host.

```shell
termix --json hosts list --folder staging --tag web
termix --json hosts get 17
termix --json status 17
```

`hosts` defaults to `list`. Exact folder/tag filters narrow the `hosts` array and `count`. Match ID, SSH address, port and username in the `get` record, which may also show enabled features. `status` returns the last observation and available timestamp.

**Metadata changes.** For `hosts update <id>`, omit `TERMIX_HOST_PASSWORD` and `TERMIX_HOST_KEY_PASSWORD` from the child environment. Even a rename merges these values into the record. Set `--name`, `--folder` or `--tags web,staging`. Replacing tags can change fleet membership. Show the record before authorizing immediate deletion with `hosts delete <id>`. Verify changes with `hosts get`.

**Operator terminal.** Provisioning, credential binding, access features, SSH identity changes and bulk migration belong in the operator's terminal.

| Command | Inputs and outcome |
| --- | --- |
| `hosts create` | Supply SSH address, username and authentication method. Defaults to port 22. Accepts a saved credential ID. Verify the returned host ID. |
| `hosts enroll` | API-key provisioning requires `--ip`. Defaults include port 22 and terminal access. Verify the returned ID. |
| `hosts export` | A normal export can contain decrypted passwords and private keys. `--output` selects a local file. `--share` asks the server to strip personal fields. Review before sharing. |
| `hosts import` | Reads a JSON array or export document of up to 100 hosts. `--overwrite` can replace records. |

Resolve any changed identity before dispatch. After a partial feature update, check both the host record and plugin configuration before retrying. [Host commands](https://docs.termix.site/cli/commands/hosts/) · [Host implementation](https://github.com/Termix-SSH/CLI/blob/v1.4.0/src/commands/hosts.ts) · [Host fields](https://github.com/Termix-SSH/CLI/blob/v1.4.0/src/commands/host-fields.ts)
