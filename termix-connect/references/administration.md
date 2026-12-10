# Account and instance administration

Scope reports to the requested records. Verify revocations from a surviving session.

| Command | Effect or selection |
| --- | --- |
| `termix --version` / `termix version` | The flag prints the local CLI version. The command also checks server reachability and reports server version and plugin count when available. |
| `termix whoami` / `termix status 17` | Check the authenticated account or last observed host status. Omit the host ID only for an inventory-wide request. |
| `termix alerts list --unread --limit 10` | Read recent unread inbox entries. Requires Alerts. `dismiss <id>` marks read, `undismiss <id>` marks unread, `delete <id>` removes. Verify with a filtered listing. |
| `termix --no-json sessions list` | Match device and session ID. `sessions revoke <sessionId>` signs out that device. `sessions revoke-all` signs out every device, including this session. |
| `termix users list --status pending` | Filters include `active`, `disabled`, `pending`. `users disable <userId>` signs the user out and blocks login and API keys. An administrator runs `users enable <userId>` in their terminal to restore access or approve registration. |
| `termix users invites list` | `revoke <inviteId>` invalidates an invite. The operator uses `create` in their terminal to grant roles, set usage/expiry limits and receive the one-time token. |
| `termix api-keys list` | Read key metadata. `revoke <keyId>` may interrupt integrations. The administrator uses `create` in their terminal for the intended user, scope and expiry, and receives the secret there. |
| `termix audit-logs --action login --limit 20` | Filter audit entries by action, user (`--user`) or count. |
| `termix access-review --kind host --user <userId>` | Review host, folder or credential shares. Filter by `--role`. Agree on the destination for `--csv` exports. |

Administrative commands require the corresponding server permission. Instance changes require separate approval. [Administrative commands](https://docs.termix.site/cli/commands/admin/) · [Account implementation](https://github.com/Termix-SSH/CLI/blob/v1.4.0/src/commands/admin.ts) · [API keys](https://github.com/Termix-SSH/CLI/blob/v1.4.0/src/commands/api-keys.ts)
