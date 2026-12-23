# Midas

Midas is a portable Claude Code framework for authorized security research. Its core consists of local commands, skills, references, and wordlists; VPS access, Discord, and hosted skill distribution are not required.

## Install

1. Install Claude Code and Node.js LTS if you plan to use the JavaScript helpers.
2. Clone this repository and open Claude Code from its root:

   ```sh
   git clone <repository-url> Midas
   cd Midas
   claude
   ```

3. Update with ordinary Git:

   ```sh
   git pull --ff-only
   ```

The core setup requires no package installation, API key, server, or network access beyond cloning/updating the repository. Review `.claude/settings.json` and your Claude Code permission prompts before running commands.

## Local configuration

Machine-specific configuration and credentials belong under `.claude/local/` and are ignored by Git. Start with `.claude/examples/env.sh.example` if you need optional integrations; copy only the variables you use and supply credentials through your local secret manager or shell environment. Never commit credentials, account data, target notes, or session state.

## Optional integrations

- **Caido / browser MCP:** configure and run these tools separately when a workflow needs them.
- **Resend / OOB callbacks:** optional providers for controlled inboxes or externally reachable callback testing. A public callback requires a separately configured, authorized endpoint or tunnel.
- **Cloudflare R2:** optional archive transport. Local archive/export is the default; R2 credentials are only needed when explicitly selecting that integration.
- **Mudhaxk Console / Fly.io:** not required by core. Legacy or team-specific adapters, if retained, are isolated under `.claude/tools/integrations/`.
- **VPS, residential proxies, Discord:** not required. Network access and egress choices remain the operator's responsibility.

## Workspace layout

Target workspaces are created under `targets/<target>/` and ignored by default. Keep scope, notes, findings, and evidence in the target workspace, not in the framework source tree. Optional locale-specific wordlist packs, when distributed, belong under `.claude/data/wordlists/packs/`; the core does not require them.

## Updating

Use the repository's normal branch/review workflow. There is no bootstrap download, remote manifest, or hosted sync service. After pulling, review `git status` and resolve local edits before proceeding.
