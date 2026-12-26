# Midas

Midas is a portable Claude Code framework for authorized security research. Its core consists of local commands, skills, references, and wordlists; VPS access, Discord, hosted skill distribution, and external dashboards are not required.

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

Example optional files live in `.claude/examples/`:

- `env.sh.example` — all optional env vars (notifications, OOB, Resend, OAuth, proxy, platform credentials)
- `playwright-caido.json.example` — optional browser MCP launch args
- `settings.local.json.example` — example enabled MCP servers list

## Notifications & input requests

Notifications use the local adapter `.claude/tools/local/notify.mjs`. It writes to stdout and `.claude/logs/notify.log`; an external webhook is used only if `NOTIFY_WEBHOOK_URL` is set. `-Type input` also writes `targets/<target>/notes/input-required-<timestamp>.md` so the operator can respond in-session.

## Optional integrations

- **Caido / browser MCP:** provision everything in one shot with `bash .claude/tools/setup-mcp.sh` — links the bundled `caido-mcp-server` (`.claude/tools/bin/`, v4.8.0 MIT), installs Playwright chromium + webkit (with a user-space WebKit lib fallback on non-Ubuntu hosts), `chrome-devtools`, `foxhound-mcp` + Firefox addon + dedicated profile, systemd --user units, and writes `.mcp.json`. Legacy browser-only path: `node .claude/tools/setup-browser.mjs`. Remaining one-time manual steps (Caido OAuth login, `FOXHOUND_SECRET`) are printed at the end.
- **Resend / OOB callbacks:** optional providers driven by `RESEND_API_KEY`, `OOB_BASE_URL`, and `OOB_DOMAIN`. Without them, use manual inbox/callback flows.
- **Residential proxies:** optional (`PROXY_CREDS`, `PROXY_IP`). All core flows work on a direct connection.
- **VPS:** not required. All tools and commands run from the local repository.

## Repository layout

```
CLAUDE.md                 # loads .claude/CLAUDE.md
README.md
.gitignore
.claude/
  CLAUDE.md               # global identity, rules, paths
  commands/               # slash commands (35+)
  skills/<name>/SKILL.md  # all skills (flat layout)
  references/             # skill-library.md, Bugcrowd VRT cache + refresh script
  tools/
    setup-mcp.sh          # full MCP provisioning (caido + playwright + chrome-devtools + foxhound)
    setup-browser.mjs     # optional Playwright MCP setup (browser-only, legacy)
    bin/                  # bundled caido-mcp-server binary (MIT)
    check-references.mjs  # validates internal path references
    targets/              # local export/import target archive
    local/                # notify.mjs, totp.js
    infra/                # callback-server, ssrf-escalation-server, browser-watchdog
    exploits/             # CVE exploit tools (nemesiis/ = CVE-2026-142748)
  examples/               # env and config examples
  guides/                 # optional guides
  references/
  wordlists/              # core wordlist
  data/wordlists/packs/   # optional locale-specific wordlist packs
```

Target workspaces are created under `targets/<target>/` (repo root) and ignored by default. Keep scope, notes, findings, and evidence in the target workspace, not in the framework source tree.

## Verifying changes

Run the built-in reference checker after editing commands or skills:

```sh
node .claude/tools/check-references.mjs
```

It reports missing `.claude/...` paths, missing skill references, and skill frontmatter problems.

## Updating

Use the repository's normal branch/review workflow. There is no bootstrap download, remote manifest, or hosted sync service. After pulling, review `git status` and resolve local edits before proceeding.
