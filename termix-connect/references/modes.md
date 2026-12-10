# Operator commands

Run these PowerShell examples from the skill directory. Replace the illustrative endpoint and host tuple with values checked against the operator's trusted Termix inventory. For any other working directory, use the full path to the guard.

```powershell
$guard = (Resolve-Path .\scripts\termix-guard.mjs).Path
$target = @('--url', 'https://termix.example.com', '--host', '17',
            '--ip', 'web-01.internal', '--port', '22', '--user', 'deploy')
node $guard mode
```

For a new operations task, use the operator's stated choice or open the three-option picker described in [SKILL.md](../SKILL.md#choose-authorization-at-task-start). For Single and Automatic, create a fresh task ID locally. Keep it for the whole task. Task policies are independent of the persistent host grant.

```powershell
$taskArgs = @('--task-id', [guid]::NewGuid().ToString())
```

## Approve one operation

For “Check whether nginx is running on staging web-01,” prepare the following request.

```powershell
$operation = @('--action', 'service-status', '--resource', 'nginx.service')
node $guard preview @taskArgs @target @operation
```

Use the preview to explain both commands in the operator's language. For example, "On https://termix.example.com, I will use `termix --url https://termix.example.com --json hosts get 17` to verify web-01.internal (deploy, port 22), then run `systemctl is-active -- nginx.service` to check whether nginx is active. May I run this check?" Wait for consent to this preview and dispatch once with its digest.

```powershell
node $guard run @taskArgs @target @operation --approved '<digest from the approved preview>'
$resultCode = $LASTEXITCODE
```

For custom maintenance, use `$operation = @('--action', 'custom', '--command-file', '.\nginx-check.txt', '--purpose', 'Check the nginx configuration syntax')`. A UTF-8 file containing `nginx -t` requests a configuration check. Show all lines of the command and explain their effect. Use a fresh preview after editing the file.

Close the task with `node $guard disarm @taskArgs`. This also invalidates a pending ticket.

## Automatic authorization

After the operator chooses Automatic for the task, bind its policy to the verified host.

```powershell
$grantJson = node $guard automatic @taskArgs @target
if ($LASTEXITCODE -ne 0) { throw 'Could not enable automatic authorization.' }
$grant = $grantJson | ConvertFrom-Json
$scopeArgs = @('--scope-id', $grant.scopeId)
```

For a routine check, show the command and its purpose. A covered preview returns `mode: automatic`. Dispatch it without another prompt.

```powershell
$check = @('--action', 'service-status', '--resource', 'nginx.service')
node $guard preview @taskArgs @target @check @scopeArgs
node $guard run @taskArgs @target @check @scopeArgs
```

For a high-risk operation, the preview returns `mode: approval-required` and a digest. Explain the exact payload and risk in the operator's language. For example, restarting nginx may interrupt traffic. Wait for consent before running the second command below. If the operator declines, skip the restart. The task keeps its automatic authorization.

```powershell
$restart = @('--action', 'service-restart', '--resource', 'nginx.service')
node $guard preview @taskArgs @target @restart @scopeArgs
node $guard run @taskArgs @target @restart --approved '<digest from the approved restart preview>'
```

An approved restart consumes its ticket. Announce and run the ordinary status check with the existing task grant. When the context makes a normally routine operation high-risk, add `--require-approval true` to its preview and use the resulting one-time ticket. It will require review again if repeated in this task. At task completion or revocation, run `node $guard disarm @taskArgs @scopeArgs`.

For custom commands, automatic mode recognizes exact diagnostic forms such as `free -h`, `df -i`, `uname -a` and `date -u` in a UTF-8 file. Use a named action when one matches the intended operation. A preview of an unrecognized payload returns a review reason and a ticket.

## Grant full access to the selected host

For "Grant full access to web-01 and check disk usage and nginx status", resolve the target and tell the operator which host the grant covers. Reuse its matching persistent grant when available. To create a new grant, enable it and retain its ID.

```powershell
$grantJson = node $guard full-access @target
if ($LASTEXITCODE -ne 0) { throw 'Could not enable full access.' }
$grant = $grantJson | ConvertFrom-Json
node $guard mode
```

Announce `df -h` to read filesystem usage and `systemctl is-active -- nginx.service` to check nginx. Explain that the guard runs the Termix host identity lookup before each dispatch. Run the operations and report the outcome of each.

```powershell
node $guard run @target --action disk-usage --scope-id $grant.scopeId
$diskCode = $LASTEXITCODE
node $guard run @target --action service-status --resource nginx.service --scope-id $grant.scopeId
$statusCode = $LASTEXITCODE
```

To include a fixed custom command in the initial grant, show its literal contents and purpose. Add `--command-file '.\nginx-check.txt'` to `full-access` for the authorized file. Repeat the option for additional files covered by the grant. Run it with `--action custom --command-file '.\nginx-check.txt' --purpose 'Check the nginx configuration syntax' --scope-id $grant.scopeId`. The guard checks the command content at dispatch. Commands outside the grant can use the ordinary one-time approval flow.

To include a specific [file transfer](files.md), [container operation](containers.md) or [plugin action](plugins-ops.md), preview its UTF-8 JSON request, then show its paths, resource, parameters, purpose, and any upload digest. Once the operator has granted that request, pass the same file to `full-access` using `--files-request`, `--container-request` or `--plugin-op-request` respectively. Each option can be repeated. Dispatch with the appropriate `--action` and `--request-file`. The grant binds the planned operation, including upload contents. Editing the JSON to select a different resource or changing the upload requires a new authorization. Standard guard previews are local. An `ops run --dry-run` is a separate CLI request to the server.

Full access has no automatic expiry. The default policy holds one persistent grant under the local OS account. For a grant explicitly limited to this task, use a fresh `@taskArgs` with `full-access --lifetime task` and include the same `@taskArgs` in every subsequent guard call. Keep the scope ID from the creation response and disarm it at task completion. Later `mode` calls omit that task's scope ID. Pass the ID to `preview --scope-id` for a task-authorized preview. To revoke the persistent grant shown above, run the following commands.

```powershell
node $guard disarm --scope-id $grant.scopeId
node $guard mode
```

## Legacy timed grant

For “Use full auto on staging web-01 for the next 10 minutes to restart nginx.service once and verify it,” use the same target tuple.

```powershell
$restart = @('--action', 'service-restart', '--resource', 'nginx.service')
$grantJson = node $guard arm @target @restart --minutes 10
if ($LASTEXITCODE -ne 0) { throw 'Could not enable full auto.' }
$grant = $grantJson | ConvertFrom-Json
node $guard mode
```

Check the returned scope and expiry. Use its `scopeId` for the authorized action. A restart may briefly interrupt traffic. The default grant spends its one restart attempt at dispatch, even if the response is lost. The paired status check remains available until disarm or expiry. If the operator explicitly requests a bounded series of restarts, add `--max-runs N` to `arm` for that resource, using the approved count from 1 to 10. The count is a ceiling. Only dispatch another restart when the task calls for it and the outcome of the previous attempt is established.

```powershell
node $guard run @target @restart --scope-id $grant.scopeId
$restartCode = $LASTEXITCODE
node $guard run @target --action service-status --resource nginx.service --scope-id $grant.scopeId
$statusCode = $LASTEXITCODE
```

At the end of a task-scoped grant, clear that specific grant. A conditional disarm avoids revoking a newer grant created by another session.

```powershell
node $guard disarm --scope-id $grant.scopeId
node $guard mode
```

For an operator's explicit “switch back to approval required now,” use `node $guard disarm` and verify with `node $guard mode`. Full-auto grants last 1–60 minutes and are stored in `~/.termix-connect-skill/policy.json` under the local OS account. One grant is active at a time. During that window, `preview` shows the plan. Switch back to approval mode before requesting an approval ticket for a different operation. Do not replace another task's active grant without the operator's direction.

If the guard reports a malformed policy, `disarm` restores approval mode. If it reports a lock, first allow a concurrent invocation to finish. A hard process termination can leave an empty `policy.lock` directory beside the policy file. Only after confirming every guard process has exited, remove that empty directory and run `disarm`.

## Action catalog

| Action | Resource | What to verify |
| --- | --- | --- |
| `uptime` | None | Read the host's uptime. |
| `disk-usage` | None | Read filesystem usage on a Unix-like host. |
| `service-status` | Exact systemd service unit | Check its active state. |
| `service-restart` | Exact systemd service unit | May interrupt service. The same grant permits `service-status` on that unit. |
| `docker-list` | None | List containers on this host. |
| `docker-status` | Exact container ID | Check the selected container. |
| `docker-restart` | Exact container ID | May interrupt traffic or jobs. The same grant permits `docker-status` on that container. |
| `custom` | UTF-8 file passed via `--command-file` | Explain the literal payload. Automatic mode recognizes selected read-only diagnostics. Full access can cover fixed payloads included in the grant. |
| `files` | JSON passed via `--request-file` | [List, display, transfer, create or delete](files.md). Only directory listings are routine. |
| `container` | JSON passed via `--request-file` | [Inventory, logs and container lifecycle](containers.md). Only inventory is routine in Automatic. |
| `plugin-op` | JSON passed via `--request-file` | [Submit a supported action on one host](plugins-ops.md). A dry run is routine. Changes and server-side approvals remain distinct. |

Use the full 64-character hexadecimal container ID from inventory for that host. Use the guarded `docker-list` action under the applicable mode to obtain container inventory. For actions that grant access to data, plan how to minimize or redact output before running them.
