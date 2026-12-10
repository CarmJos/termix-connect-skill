# Fleets, SSH tunnels and WireGuard gateways

## Fleet inventory and membership

Use the operator's trusted instance and the authorization selected for the task. Native read-only inventory uses `termix fleets list` and `termix fleets members <fleetId>`. Identify the fleet by ID. Member lists can include hosts selected by tag rules as well as manually added hosts. An existing single-host grant covers only its registered target.

The native CLI also supports `fleets create`, `delete`, `add-host` and `remove-host`. Follow the instance-level authorization rules for changes to shared inventory. Identify the affected fleet and host before a membership change, then verify with `members`. Removing a manual member leaves tag-based membership in effect if its rule still matches. Deleting a fleet removes the grouping and leaves its hosts in the instance.

Fleet-wide `exec` runs across multiple hosts. Leave dispatch in the operator's terminal. For reviewing its results, inspect each host's identity and outcome. An aggregate failure can coexist with successful changes on other members. Reconcile individual results before any retry. [Official fleet commands](https://docs.termix.site/cli/commands/fleets/)

## Tunnel inventory and changes

Use `termix tunnel list` for tunnel status on the instance and `termix tunnel show <hostId>` for a host's configured tunnels and indexes. Distinguish the configured index used for starting or editing a tunnel from the full runtime name used for stopping it. Scope any inventory request to what the operator needs.

For a requested network change, identify the selected tunnel and affected endpoints, show the expected connectivity impact, and direct the operator to their terminal. Termix supports local, remote and dynamic tunnel modes, with optional automatic startup. The CLI supports creating, editing or removing host tunnel configurations (`add`, `edit`, `remove`) and changing runtime state (`start`, `stop`). Use the local `termix tunnel --help` for the installed version. Verify the resulting state from inventory. [Official tunnel commands](https://docs.termix.site/cli/commands/tunnels-and-docker/#termix-tunnel) · [Tunnel command definitions in CLI 1.4.0](https://github.com/Termix-SSH/CLI/blob/v1.4.0/src/commands/tunnel.ts)

## Gateway inventory and operations

CLI 1.4.0 includes a `tunnel gateway` group for WireGuard gateways. Native `list` and `show` return the configured gateways and a gateway's ports. Keep returned topology within the requested scope. A gateway involves two hosts and can expose services on a public endpoint.

For operator-run maintenance, the native group includes gateway setup and removal (`create`, `apply`, `remove`), host-side state inspection (`check`), listening-port discovery (`scan`), and changes to published ports (`port add`, `enable`, `disable`, `remove`). Direct the operator to `termix tunnel gateway --help` and `termix tunnel gateway port --help` in their terminal. The skill's host guard provides no gateway or port-forwarding action. [Official gateway command definitions](https://github.com/Termix-SSH/CLI/blob/v1.4.0/src/commands/gateway.ts)
