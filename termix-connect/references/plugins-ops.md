# Plugins, action runs and API discovery

## Discover capabilities

After selecting the task's authorization mode and trusted instance, run `termix --json plugins list` to see installed plugins. In CLI 1.4.0 the JSON object contains `count` and `plugins`. Inspect a plugin's ID, enabled state, version and associated CLI commands. Installation and activation are separate prerequisites. A missing plugin usually yields exit 8. Remote-execution commands use 255 for CLI or API errors so they can return the remote program's exit code.

| Feature | Server plugin |
| --- | --- |
| `files` | File Manager |
| `ssh` | SSH Terminal |
| `exec`, `snippets` | Snippets |
| `docker`, `tunnel`, `fleets`, `alerts` | Docker, Tunnels, Fleets and Alerts, respectively |

`termix api` is the official general-purpose client for a specific Termix route, including plugin routes. It can send query parameters or JSON bodies and return raw output. Use the named module for supported agent tasks. For a route without a supported command, point the operator to its official documentation for use in their trusted terminal. A new path, mutation or secret-bearing response has its own authorization and output implications. [Official plugin and API commands](https://docs.termix.site/cli/commands/plugins-and-api/)

## Discover and monitor plugin actions

`termix ops` also accepts the alias `termix actions`. Its catalog depends on the installed plugins and the authenticated account. Discover action IDs and their required inputs from that catalog.

```shell
termix --json ops list --search docker
termix --json ops describe docker.restart-container
termix --json ops runs --host 17 --limit 5
```

| Command | How to use the result |
| --- | --- |
| `ops list` / `ops describe <id>` | The catalog gives action IDs. The definition describes availability, scope (host, resource or server), risk and input schema. Describing an action does not start it. |
| `ops run` | Native submission accepts targets, typed inputs and a dry run. Use the guarded requests below for supported actions on one verified host. For other catalog actions, server scope or multiple hosts, the operator can use their own terminal. |
| `ops runs` / `ops status <runId>` | List recent runs by host, status or limit. Use the full ID from JSON to inspect one run. `--wait` polls through running and pending-approval states, so first check status without it when a human decision may be needed. |
| `ops approvals` | Inspect the pending approval queue when the operator requests this instance-level view. A pending result is not a completed action. |
| `ops approve` / `ops reject` | Take an approval ID and accept an optional comment. Approval can dispatch the action and requires a signed-in session. Leave the server-side decision to an authorized human. A local skill grant cannot answer that request. |
| `ops cancel <runId>` | Following explicit approval for that exact run, request cancellation or withdraw a pending request. Recheck status before reporting the effect. |

Report the action ID, run ID, status and approval ID when one is returned. For `ops run`, exit 9 means an approval is pending, 10 means mixed outcomes, and 1 can indicate that every attempted target failed. Inspect the reported outcomes before considering another submission. [Official action guide](https://docs.termix.site/cli/commands/actions/) · [Termix CLI 1.4.0 action implementation](https://github.com/Termix-SSH/CLI/blob/v1.4.0/src/commands/ops.ts)

## Submit an action on one host

Check the action definition and target on the selected instance. For example, to request a dry run of a service restart, save this UTF-8 JSON to a local file named `plugin-op.json`.

```json
{"id":"service-manager.restart","target":"nginx.service","dryRun":true}
```

Use the verified `@target`, task policy and guard path from the [authorization guide](modes.md). In Single mode, the following command previews the exact request.

```powershell
$operation = @('--action', 'plugin-op', '--request-file', '.\plugin-op.json')
node $guard preview @taskArgs @target @operation
```

Show the proposed Termix command and its purpose. Dispatch the approved preview using the matching `run` invocation in the authorization guide. The optional `dryRun` field requests a server-side preview. Treat a dry run and an actual change as separate requests. Explain the effect and authorize the actual change before dispatch.

| Request `id` | Request fields |
| --- | --- |
| `service-manager.restart` | `target` identifies the service unit, such as `nginx.service`. |
| `docker.restart-container`, `docker.remove-container` | `target` is the full container ID. For removal, explain which container will be deleted. |
| `kubernetes.scale-workload` | `target` identifies the workload, such as `deployments/demo/web`. Include the desired integer `replicas`. |

For a destructive action that requires CLI confirmation, include `"confirmDestructive":true` in the request after explaining the impact. Under Full access, `--plugin-op-request '.\plugin-op.json'` on the grant authorizes that exact request. A write outside the grant needs an individual approval. Termix may hold the run for a separate server-side decision. Keep the action on its plugin approval path and report its pending state to the operator.
