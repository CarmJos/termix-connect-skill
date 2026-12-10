# Docker and Podman

Enable Docker on the instance and host. Termix detects Podman automatically. The operator handles authentication prompts in their terminal. [Official container commands](https://docs.termix.site/cli/commands/tunnels-and-docker/#termix-docker)

Use the [guard](modes.md) with `--action container --request-file <path>`. Supply UTF-8 JSON, e.g. `{"op":"logs","containerId":"<full ID>","tail":25}`.

| `op` | Inputs and result |
| --- | --- |
| `ps` | No other fields. Match name, image and state, then use the full 64-character lowercase hex ID from JSON inventory. |
| `logs` | `containerId`, optional positive integer `tail` (default 50). Output is raw text. Redact sensitive values when quoting. |
| `start`, `stop`, `restart`, `pause`, `unpause` | `containerId`. The CLI acknowledges dispatch. Verify state with `--action docker-status --resource <full ID>` and check application readiness if requested. |

Automatic treats only inventory as routine. Full access covers inventory and restart. Enroll other exact requests with `full-access --container-request <path>` or obtain one-time approval. Existing shortcuts include `--action docker-list` and `--action docker-restart --resource <full ID>`. [CLI implementation](https://github.com/Termix-SSH/CLI/blob/v1.4.0/src/commands/docker.ts)
