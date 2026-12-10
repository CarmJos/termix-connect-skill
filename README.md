<div align=center>
<img src=".doc/images/banner.png" alt="Termix Connect banner" />

[![MIT License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js 22.12+](https://img.shields.io/badge/Node.js-22.12%2B-43853d.svg)](https://docs.termix.site/cli/installation/)

README LANGUAGES [ [**English**](README.md) | [中文](README_zh.md)  ]
</div>

# Termix Connect _(remote server administration for AI agents)_

<img src=".doc/images/logo-bg.svg" width="150" align="right" alt="Termix Connect logo" />

Manage SSH hosts registered in Termix with any AI agent that supports Agent Skills (`SKILL.md`) and can run the Termix CLI. Ask it to transfer files over SFTP, inspect container logs, or restart a service. You choose which operations need approval. The agent shows each command and explains its purpose before running it.

> [!CAUTION]
> This skill lets an AI agent access and manage your servers. **You are responsible for the permissions you grant and the actions your agent takes.** Grant only the access needed for the task. Before approving a high-risk command, check which host it targets and what it could affect.
>
> This project does not guarantee the safety of agent actions or accept liability for any resulting data loss, service interruptions, or other damage.

## Features

- **Host verification.** The agent checks the registered host ID, SSH address, port, and username so it can distinguish hosts that share a name across environments.
- **Visible commands.** In every authorization mode, the agent shows you the command, the target host, and the purpose before it runs anything. Afterward, it reports the result, including failures and outcomes it could not verify.
- **SFTP file management.** Browse directories, read short text files, transfer binary files, create directories, and move remote files to trash or delete them permanently. [File operations guide](termix-connect/references/files.md)
- **Task guides.** Check disks and systemd services, read container logs, or change a container's state. The skill also has guides for host inventory, fleets, tunnels, accounts, and plugin actions. [Browse the task guides](termix-connect/SKILL.md#find-the-task-guide)

## Installation and setup

### 1. Deploy Termix and register your SSH hosts

If you already run Termix, check that the plugins and hosts you need are available in your instance. For a new deployment, you can use Docker Compose. [Docker installation guide](https://docs.termix.site/install/server/docker/) · [Other installation methods](https://docs.termix.site/install/)

### 2. Install the Termix CLI on the machine that runs your agent

The skill and the npm version of the CLI require **Node.js 22.12 or later**. Check your Node.js version, install the CLI, and verify the installation. [CLI installation guide](https://docs.termix.site/cli/installation/)

```shell
node --version
npm install -g @termix-ssh/cli
termix --version
```

### 3. Sign in and verify the connection

Open a terminal as the same local user who runs the agent. Replace the example URL with your Termix instance URL, then enter your username, password, and two-factor authentication code if prompted. For single sign-on, append `--sso` to the login command. [CLI authentication guide](https://docs.termix.site/cli/authentication/)

```shell
termix login --url https://termix.example.com
termix whoami
termix hosts list
```

Use `whoami` to verify the account and instance, then use `hosts list` to find the numeric ID of your target host. The examples below use host `17`.

### 4. Install the skill using one of three methods

**Download the release ZIP.** Under **Assets** in the latest stable release, download `termix-connect.zip`. Extract the entire `termix-connect/` folder into your agent’s skills directory. For example, a user-level Codex installation should contain `~/.agents/skills/termix-connect/SKILL.md`. To install it for a single project, extract the folder into that project’s `.agents/skills/` directory. [Download the latest release](https://github.com/CarmJos/termix-connect-skill/releases/latest)

**Install with npm.** Run the following command in your terminal. It uses `npx` to run the installer from the release and installs the matching skill version under `.agents/skills/` in your home directory.

```shell
npx --yes https://github.com/CarmJos/termix-connect-skill/releases/latest/download/termix-connect-installer.tgz
```

For a project-level installation, append `--dir .agents/skills` to the command. If your agent uses a different skills directory, pass it with `--dir`. The installer creates `termix-connect/` inside that directory. You can run the installer again for the same version. If the destination contains an older version or local changes, move the existing folder aside before installing the new version.

To run the installer by package name from GitHub Packages, sign in with a personal access token (classic) that has the `read:packages` scope. If you’re already signed in, run just the second command. [GitHub Packages authentication for npm](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-npm-registry#authenticating-with-a-personal-access-token)

```shell
npm login --scope=@carmjos --registry=https://npm.pkg.github.com --auth-type=legacy
npx --yes --registry=https://npm.pkg.github.com @carmjos/termix-connect@latest
```

**Ask your agent to install it.** Send this prompt to an agent that can access GitHub and manage local files.

> Download the `termix-connect.zip` release asset from https://github.com/CarmJos/termix-connect-skill/releases/latest, install the `termix-connect/` folder from the archive into your user-level skills directory, and confirm that you can read its `SKILL.md`.

Once installed, you can invoke `termix-connect` in your agent. The examples below use the Codex syntax, `$termix-connect`.

## Usage examples

### Choose an authorization mode when a task starts

> $termix-connect Check disk usage on host 17.

If your request doesn’t specify a mode, the agent asks “Which authorization mode would you like to use for this task?” in your language before connecting to Termix.

| Option | When the agent asks for approval |
| --- | --- |
| **Single authorization** | Before each operation. You review the command and its purpose, then approve it for one execution. |
| **Automatic authorization (recommended)** | Before high-risk operations. Disk usage and service status checks run directly. Restarting a service or container requires approval. |
| **Full access authorization** | Routine queries, built-in maintenance actions, and specific commands or requests included in the grant run on the selected host without further approval. |

Your choice applies throughout the task. When you start a new task without specifying a mode, the agent asks again, even if that host already has a full access grant. Commands are shown exactly as written. Questions, explanations, and results are given in your language.

### Request automatic authorization explicitly

> $termix-connect Use automatic authorization to check nginx on host 17. If it has stopped, restart it and verify that it’s running.

The agent explains that `systemctl is-active -- nginx.service` checks whether nginx is running, then executes it. If nginx has stopped, the agent shows you `systemctl restart -- nginx.service`, explains how the restart will affect the service, and waits for your approval. It can then check the service status again without another prompt.

Automatic authorization also covers common read-only custom commands that the guard recognizes. If the guard cannot determine what a script will do, it treats the script as high risk. The agent shows you the full command and asks for one-time approval.

### Browse a directory and download a file

> $termix-connect Use automatic authorization to list /srv/reports on host 17, then download daily.csv to my current local directory as daily-17.csv.

The agent lists the remote directory, then shows you the download command and both paths. The transfer starts after you approve it. If the destination already exists, the guard preserves the file and asks you to choose a new filename.

### Grant or revoke full access

> Grant full access to host 17 on the current Termix instance. Check its disk usage and uptime.

Since you chose full access, the agent explains that `df -h` shows filesystem usage and `uptime` shows how long the host has been running. It then runs both commands and reports the results.

By default, the host grant stays active until you revoke it. You can reuse it by selecting full access for a later task. To limit the grant to the current task, say “for this task only” when granting access.

You can include specific custom commands, file transfers, container operations, or plugin actions in the grant. The agent can repeat those exact requests. An upload also binds the file contents, so changing the source file requires fresh approval.

> Revoke full access to host 17 and ask for approval before each operation.

After revocation, the agent asks for approval before each remaining operation in the task. Find execution instructions and official sources in the [task guides](termix-connect/SKILL.md#find-the-task-guide). For grant scopes and command examples, see the [authorization guide](termix-connect/references/modes.md).

## License

Termix Connect is licensed under the [MIT License](LICENSE).
