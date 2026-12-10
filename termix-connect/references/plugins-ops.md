# Plugins and action runs

`termix --json plugins list` returns `count` and `plugins`. Check ID, version, enabled state and associated commands. Required plugins include File Manager for `files`, SSH Terminal for `ssh`, Snippets for `exec`/`snippets`, and Docker, Tunnels, Fleets or Alerts for their respective commands. Missing plugins usually return 8. Remote execution returns 255 for CLI/API errors.

`termix api` accepts raw routes, query parameters and JSON bodies, for core and plugin endpoints. Use named commands for agent tasks. For a route without a supported command, direct the operator to its official documentation and their terminal. [Plugin and API commands](https://docs.termix.site/cli/commands/plugins-and-api/)

## Catalog and run tracking

`termix ops` (alias `actions`) exposes the installed plugins' actions available to the signed-in account.

| Command | Decision or result |
| --- | --- |
| `ops list --search docker` / `ops describe <id>` | Find the action ID, availability, host/resource/server scope, risk and input schema. |
| `ops run` | Submit a target and typed inputs, optionally as a dry run. Use the guard below for supported single-host requests. Other actions, multiple hosts and server-wide submissions belong in the operator's terminal. |
| `ops runs --host 17 --limit 5` / `ops status <runId>` | Filter runs by host, status or count. Take the full run ID from JSON. Start with a single status check because `--wait` polls through pending approval. |
| `ops approvals` | Inspect pending approvals when the operator requests this instance-wide view. |
| `ops approve` / `ops reject` | An authorized person decides in their signed-in session using the approval ID and an optional comment. Approval can dispatch the action. |
| `ops cancel <runId>` | Obtain approval for that run before cancellation or withdrawal. Verify with `status`. |

Report action ID, run ID, status and any approval ID. For `ops run`, exit 9 means pending approval, 10 means mixed results, and 1 can mean all targets failed. Inspect the existing run before resubmitting. [Action commands](https://docs.termix.site/cli/commands/actions/) · [CLI implementation](https://github.com/Termix-SSH/CLI/blob/v1.4.0/src/commands/ops.ts)

## Guarded single-host requests

Check the catalog definition first. Use `--action plugin-op --request-file <path>` with the [guard](modes.md). For a service dry run, save this UTF-8 JSON.

```json
{"id":"service-manager.restart","target":"nginx.service","dryRun":true}
```

| `id` | Required fields |
| --- | --- |
| `service-manager.restart` | `target` is the systemd service unit. |
| `docker.restart-container`, `docker.remove-container` | `target` is the full container ID. Removal requires `"confirmDestructive":true` for a live run. |
| `kubernetes.scale-workload` | `target` such as `deployments/demo/web` and a nonnegative integer `replicas`. |

Guard `preview` is local. A dispatched `dryRun:true` requests a server-side preview and is routine in Automatic mode. Authorize the actual change separately, including destructive confirmation when required. Use `--plugin-op-request <path>` to enroll the exact request in Full access. Termix may still require a server-side approval.
