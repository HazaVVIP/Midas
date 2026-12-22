#!/bin/bash
# tmux-watchdog — self-heal infra processes if they die (NOT session-presence:
# remain-on-exit keeps dead windows). Runs every 2 min from cron, wrapped in
# `timeout 60`. Safe on a healthy server: pgrep succeeds, nothing changes.
export PATH="$HOME/.local/bin:/usr/bin:/bin"

# MiMo proxy
if ! pgrep -f 'node .*mimo-proxy\.mjs' >/dev/null 2>&1; then
    timeout 10 tmux kill-session -t mimo-proxy 2>/dev/null
    tmux new -d -s mimo-proxy 'while true; do node /home/mudhaxk/hacking/.claude/scripts/mimo-proxy.mjs; sleep 2; done'
fi

# Caido CLI
if ! pgrep -f 'caido-cli --listen' >/dev/null 2>&1; then
    timeout 10 tmux kill-session -t caido 2>/dev/null
    tmux new -d -s caido 'caido-cli --listen 127.0.0.1:8080 --no-open'
fi
