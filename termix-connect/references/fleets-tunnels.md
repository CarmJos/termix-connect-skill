# Fleets, SSH tunnels and WireGuard gateways

## Fleets

Use `termix fleets list` and `fleets members <fleetId>` for inventory. For `create`, `delete`, `add-host` or `remove-host`, obtain instance-level approval for the specific fleet and affected hosts. Verify membership with `members`. Removing a manual member preserves matching tag-based membership. Deleting a fleet preserves its hosts.

Fleet-wide `exec` runs in the operator's terminal. A single-host grant covers only its host. Check each host's outcome before retrying a partial failure. [Fleet commands](https://docs.termix.site/cli/commands/fleets/)

## SSH tunnels

Native `termix tunnel list` reports runtime names and status. `tunnel show <hostId>` reports configured tunnels and indexes. For operator-run changes, identify affected endpoints and connectivity impact. `add`, `edit` and `remove` manage local, remote or dynamic tunnel configurations with optional automatic startup. `start` uses a host and configured index, `stop` the full runtime name. Verify with inventory. [Tunnel guide](https://docs.termix.site/cli/commands/tunnels-and-docker/#termix-tunnel) · [1.4.0 commands](https://github.com/Termix-SSH/CLI/blob/v1.4.0/src/commands/tunnel.ts)

## WireGuard gateways

Native `termix tunnel gateway list` and `show` inspect gateways and published ports. A gateway connects two hosts and can expose a service publicly. Leave setup and removal (`create`, `apply`, `remove`), host checks and discovery (`check`, `scan`), and port changes (`port add`, `enable`, `disable`, `remove`) in the operator's terminal. Use the relevant subgroup's `--help` for arguments. [Gateway commands](https://github.com/Termix-SSH/CLI/blob/v1.4.0/src/commands/gateway.ts)
