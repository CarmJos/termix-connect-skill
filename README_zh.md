<div align=center>
<img src=".doc/images/banner.png" alt="Termix Connect 项目横幅" />

[![MIT License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js 22.12+](https://img.shields.io/badge/Node.js-22.12%2B-43853d.svg)](https://docs.termix.site/cli/installation/)

README LANGUAGES [ [English](README.md) | [**中文**](README_zh.md)  ]

</div>

# Termix Connect _（AI Agent 远程运维技能）_

<img src=".doc/images/logo-bg.svg" width="150" align="right" alt="Termix Connect 项目标识" />

让支持 Agent Skills（`SKILL.md`）且能运行 Termix CLI 的 AI Agent 管理已登记的 SSH 主机。
您可以使用此Skill，安排Agent通过 SFTP 传输文件、查看容器日志或重启服务。
与此同时，哪些操作需要批准由您决定, Agent 会在执行前展示每条命令并说明用途。

> [!CAUTION]
> 本技能仅为 AI Agent 提供访问和操作服务器的能力。**由您对授予 Agent 的权限及其执行的操作负责。** 请仅授予当前任务所需的权限，并在批准高风险命令前仔细核对目标主机和可能的影响。
>
> 本项目**不保证** Agent 操作的安全性，也绝不对这些操作造成的数据丢失、服务中断或其他损失承担任何责任。敬请谅解。

## 特性 & 优势

- **按主机执行。** 使用登记的主机 ID、SSH 地址、端口和用户名核对目标，适用于同名主机或不同环境。
- **命令可见。** 无论采用哪种授权方式，Agent 都会在聊天中说明具体命令、目标和用途，执行后报告实际结果。失败或无法确认结果时也会说明。
- **通过 SFTP 管理文件。** 浏览目录、读取短文本、上传或下载二进制文件、创建目录，以及将远程文件移入回收站或永久删除。[文件操作指南](termix-connect/references/files.md)
- **按任务查阅运维指南。** 检查磁盘和 systemd 服务、查看容器日志或调整容器状态。需要管理主机清单、主机组、隧道、账户或插件操作时，可从主技能文件找到对应模块。[功能索引](termix-connect/SKILL.md#find-the-task-guide)

## 安装与配置

### 1. 部署 Termix 服务并登记主机

已有 Termix 实例的用户可直接核对插件和主机。新部署可使用 Docker Compose。
具体部署方式见 [Docker 部署原文](https://docs.termix.site/install/server/docker/) 或 [其他部署方式](https://docs.termix.site/install/) 。

### 2. 在运行 Agent 的设备上安装 Termix CLI

本技能及 npm 版 CLI 需要 **Node.js 22.12 或更高版本**。
在本机终端检查 Node.js 版本，安装 CLI，然后检查安装结果。
详见 [CLI 安装原文](https://docs.termix.site/cli/installation/)。

```shell
node --version
npm install -g @termix-ssh/cli
termix --version
```

### 3. 登录并验证

使用运行 Agent 的同一个本机用户，在自己的终端执行以下命令。将示例地址换成您的 Termix 实例地址，按提示输入用户名、密码和双因素验证码（如已启用）。
使用单点登录的用户可在登录命令末尾添加 `--sso`。具体详见 [CLI 登录原文](https://docs.termix.site/cli/authentication/) 。

```shell
termix login --url https://termix.example.com
termix whoami
termix hosts list
```

`whoami` 用于核对登录账号和实例，`hosts list` 用于查找目标主机的数字 ID。后文以主机 `17` 为例。

### 4. 安装技能（三选一）

**从 Release 下载 ZIP。** 在最新正式版的 **Assets** 中下载 `termix-connect.zip`。
将压缩包里的整个 `termix-connect/` 文件夹解压到 Agent 的技能目录。
以 Codex 为例，用户级安装完成后应能找到 `~/.agents/skills/termix-connect/SKILL.md`。
若仅供当前项目，则需要将它放到项目的 `.agents/skills/` 下。
您可以在这里 [下载最新 Release](https://github.com/CarmJos/termix-connect-skill/releases/latest) 。

**用 npm 快速安装。** 在终端运行以下命令。它用 `npx` 执行随 Release 提供的安装器，将同版本技能写入用户目录下的 `.agents/skills/`。

```shell
npx --yes https://github.com/CarmJos/termix-connect-skill/releases/latest/download/termix-connect-installer.tgz
```

如需项目级安装，在命令末尾加上 `--dir .agents/skills`。其他 Agent 可以将 `--dir` 指向自己的技能目录，安装器会在其中创建 `termix-connect/`。
同一版本可以重复安装。如果目标目录保留了旧版本或本地修改，请先将旧目录移到别处，再安装新版。

如果您希望通过 GitHub Packages 按包名运行安装器，首次登录时使用具有 `read:packages` 权限的个人访问令牌（classic）。
已登录的用户可直接执行第二行。您可参考 [GitHub Packages 的 npm 登录说明](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-npm-registry#authenticating-with-a-personal-access-token) 。

```shell
npm login --scope=@carmjos --registry=https://npm.pkg.github.com --auth-type=legacy
npx --yes --registry=https://npm.pkg.github.com @carmjos/termix-connect@latest
```

**用一句话让 Agent 安装。** 将下面这句话发给能访问 GitHub 并管理本地文件的 Agent。

> 请从 https://github.com/CarmJos/termix-connect-skill/releases/latest 下载发布附件 `termix-connect.zip`，
> 把其中的 `termix-connect/` 安装到你使用的用户级技能目录，并确认你能读取其中的 `SKILL.md`。

安装完成后，即可在 Agent 中调用 `termix-connect`。下文以 Codex 的 `$termix-connect` 写法演示。

## 使用示例

### 开始任务时选择授权方式

> $termix-connect 请检查主机 17 的磁盘占用。

如果请求里没有指定授权方式，Agent 会在连接 Termix 前，用您当前使用的语言询问“本次任务使用哪种授权方式？”，并提供以下选项。

| 选项 | 什么时候需要您确认 |
| --- | --- |
| **单次授权** | 每次操作前查看命令和用途，批准后执行一次。 |
| **自动授权（推荐）** | 常规检查直接执行，只有高危操作才会再次询问。例如检查磁盘用量或查询服务状态可以直接执行，重启服务或容器需要确认。 |
| **完全访问授权** | 指定主机上的常规查询、内置维护操作，以及授权时明确列入的命令或请求可直接执行。 |

选定后，同一任务沿用该方式。开始另一项任务时，如果请求里没有指定授权方式，Agent 会再次询问，包括该主机已有完全访问授权的情况。无论您使用哪种语言，命令都会保留原文，询问、用途说明和执行结果会使用您的语言。

### 在请求中指定自动授权

> $termix-connect 使用自动授权，检查主机 17 的 nginx 状态。如果已经停止，请重启并验证。

Agent 会说明 `systemctl is-active -- nginx.service` 用于查询服务状态，随后直接执行。
如果 nginx 已经停止，Agent 会展示 `systemctl restart -- nginx.service` 并说明对服务的影响，等您批准后执行。随后检查服务状态时无需再次确认。

自动授权也适用于守卫能识别的常见只读自定义命令。对于无法确认影响的脚本，守卫按高危操作处理，Agent 会展示完整命令并请求单次批准。

### 浏览目录并下载文件

> $termix-connect 使用自动授权，列出主机 17 的 /srv/reports，然后把其中的 daily.csv 下载到本机当前目录，保存为 daily-17.csv。

Agent 会先列出远程目录，再展示下载命令、源路径和本地目标，等您批准后传输文件。若本机已有同名文件，守卫会保留它，并提示选择新的文件名。

### 授予或撤销完全访问

> 授予当前 Termix 实例的主机 17 完全访问。请检查这台主机的磁盘占用和运行时长。

因为您已指定完全访问授权，Agent 会直接说明 `df -h` 用于查看文件系统容量、`uptime` 用于查看开机时长，然后执行并报告结果。
该主机的授权默认持续到您撤销，后续任务选择完全访问时可继续使用。
如只希望本次有效，请在授权时注明“仅限本次任务”。

如果运维流程包含固定的自定义命令、文件传输、容器或插件操作，可在授权时一并列出具体请求。以后执行相同请求会直接放行。上传时还会校验文件内容；源文件发生变化后需要重新批准。

> 撤销主机 17 的完全访问，恢复逐条批准。

撤销后，本次任务后续操作按单次授权处理。各项功能的执行方式与官方资料见[功能索引](termix-connect/SKILL.md#find-the-task-guide)，授权范围与命令示例见[授权指南](termix-connect/references/modes.md)。

## 开源协议

本项目采用 [MIT License](LICENSE)。
