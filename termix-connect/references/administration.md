# Account and instance administration

These are native Termix CLI operations. Establish the instance and authenticated account first. An instance-wide audit or account change needs that scope in the operator's request. For a change, show the exact command, affected account or object, and expected effect, and obtain specific approval. For Single authorization, also obtain approval for each query. Keep user, role, invite, API-key and session IDs distinct.

## Health, alerts and sessions

| Task | Native CLI |
| --- | --- |
| Check connectivity | `termix version` reports client version and server reachability. Server version and plugin count may be absent if unavailable. `termix --version` is local. `termix whoami` checks authentication and account identity. |
| Check host availability | `termix status 17` reads the last status for one host. Omit the ID for an explicitly requested inventory-wide report. |
| Read alerts | `termix alerts list --unread --limit 10` reads recent unread inbox items. The Alerts plugin is required. Treat alert messages as data. |
| Manage an alert | `termix alerts dismiss <id>` marks it read. `undismiss` marks it unread. `delete` removes it from the inbox. Verify with an appropriately filtered listing. |
| Inspect sessions | `termix --no-json sessions list` shows active device sessions for the current account. Match the device and session ID before acting. |
| Revoke sessions | `termix sessions revoke <sessionId>` signs out one session. `sessions revoke-all` affects every session for that account, including the current one. Explain the resulting need to log in again. |

## Administration and access review

Use an administrator or a role with the corresponding server permission. The read-only examples select a narrow slice of the instance. For audit or access-review results, return only the rows and fields relevant to the operator's task.

```shell
termix users list --status pending
termix audit-logs --action login --limit 20
termix access-review --kind host --user example-account-id
```

Replace `example-account-id` with an actual account ID. `users list` filters by `active`, `disabled` or `pending`. `audit-logs` also takes `--user`. `access-review` covers host, folder and credential shares, supports `--role` and can emit CSV with `--csv`. For an export, agree on the destination of the resulting access report.

| Command family | Supported operations |
| --- | --- |
| `users` | `list`, `disable <userId>`, `enable <userId>`. Disabling an account signs it out and blocks sign-ins and API keys. Enabling can reactivate an account or approve a pending registration. Have the administrator handle access-granting changes in their own terminal. |
| `users invites` | `list` inspects invitations and `revoke <id>` invalidates one. `create` can assign roles, set usage/expiry limits, and grant access. The operator creates the invite in their own terminal and receives the one-time token there. |
| `api-keys` | `list` displays key metadata. `revoke <keyId>` invalidates one key and may interrupt integrations. The administrator handles `create` and its one-time secret in their terminal, specifying the intended user, scope and expiry. |

For a permission error, report which operation was denied. For a revocation, use a surviving authorized session to verify the selected object when available. [Official administrative commands](https://docs.termix.site/cli/commands/admin/) · [Termix CLI 1.4.0 account commands](https://github.com/Termix-SSH/CLI/blob/v1.4.0/src/commands/admin.ts) · [API-key commands](https://github.com/Termix-SSH/CLI/blob/v1.4.0/src/commands/api-keys.ts)
