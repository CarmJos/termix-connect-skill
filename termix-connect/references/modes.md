# Guard commands

Resolve the guard from the skill directory. Substitute the verified host and the action from its task guide. Create one fresh task ID for Single, Automatic or task-only Full. Use `$taskArgs = @()` for persistent or legacy grants.

```powershell
$guard = (Resolve-Path ./scripts/termix-guard.mjs).Path
$target = @('--url','https://termix.example.com','--host','17','--ip','web-01.internal','--port','22','--user','deploy')
$taskArgs = @('--task-id',[guid]::NewGuid().ToString())
$scopeArgs = @()
$operation = @('--action','service-status','--resource','nginx.service')
```

## Choose the grant

| Selected mode | Setup |
| --- | --- |
| Single | Use the fresh task ID and empty `$scopeArgs`. This isolates the task from persistent grants. |
| Automatic | Create the task grant with `node $guard automatic @taskArgs @target`. |
| Full | For task-only access, create a [task grant](#grant-full-access-to-the-selected-host). Otherwise inspect `node $guard mode` for a matching persistent grant or create one. |

Capture a successful grant response as `$grant` with `ConvertFrom-Json`. Set `$scopeArgs = @('--scope-id', $grant.scopeId)`. Keep task scope IDs from creation because later `mode` calls omit them.

## Preview and dispatch

```powershell
$preview = node $guard preview @taskArgs @target @operation @scopeArgs | ConvertFrom-Json
if ($LASTEXITCODE -ne 0) { throw 'Preview failed.' }
```

Explain each entry in `$preview.commands` and its impact. Dispatch according to the returned mode.

- **`approval-required`** — wait for consent to this exact preview, then run `node $guard run @taskArgs @target @operation --approved $preview.digest`. Each ticket lasts ten minutes and permits one dispatch. Re-preview after changes, expiry or replacement.
- **Covered grant** — run `node $guard run @taskArgs @target @operation @scopeArgs`. In Automatic, use `--require-approval true` on a preview when local context makes a routine operation high risk. The same operation then needs review for the rest of the task.

Check `$LASTEXITCODE`. A one-time approval leaves the grant available for subsequent covered checks. On completion close a task policy with `node $guard disarm @taskArgs @scopeArgs`. On revocation disarm the intended policy and verify with `node $guard mode @taskArgs`.

## Grant full access to the selected host

For new persistent Full access, set `$taskArgs = @()` and run `node $guard full-access @target`. For task-only Full use `node $guard full-access @taskArgs @target --lifetime task` with a fresh UUID. Capture the returned JSON as `$grant`. A persistent grant lasts until revoked. Keep other sessions' grants intact.

Full covers built-in maintenance and routine queries on that host. To enroll additional operations at creation, disclose the exact payload or preview first. Repeat `--command-file`, `--files-request`, `--container-request` or `--plugin-op-request` for each approved file. For uploads the grant binds paths and file contents. Obtain a one-time ticket for a different request. Revoke a persistent grant with `node $guard disarm --scope-id $grant.scopeId` and check `node $guard mode`.

## Legacy timed grant

Only for an explicitly bounded built-in operation, use `node $guard arm @target @operation --minutes 10` (1–60 minutes). Run with its scope ID. A restart grant covers the paired status check and spends one attempt at dispatch. Use `--max-runs N` (1–10) only for an approved restart count. Disarm by scope ID before switching to one-time tickets.

A malformed policy can be reset with `disarm`. On a lock error wait for the concurrent guard. If all guards have exited, remove only the stale empty lock directory beside the policy in `~/.termix-connect-skill/` and retry.
