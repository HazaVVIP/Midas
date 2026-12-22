#!/usr/bin/env bash
# Auto-start Claude Code in tmux sessions (sourced from ~/.bashrc)

if [ -n "$TMUX" ] && [ -z "$CLAUDE_AUTO_STARTED" ]; then
    export CLAUDE_AUTO_STARTED=1

    [ -f ~/hacking/.claude/env.sh ] && . ~/hacking/.claude/env.sh

    # MiMo backend removed 2026-11-17 -- falling back to env.sh backend (deepseek)
    unset ANTHROPIC_API_KEY
    export CLAUDE_CODE_MAX_OUTPUT_TOKENS=64000

    SESSION_NAME=$(tmux display-message -p "#S" 2>/dev/null || echo "hunt")

    echo ""
    echo "============================================"
    echo "  MUDHAXK VPS - Starting Claude Code"
    echo "  Target: $SESSION_NAME"
    echo "  Model: claude.ai subscription (OAuth)"
    echo "============================================"
    echo ""

    cd ~/hacking

    RESUME_FILE="$HOME/.claude/last-session-$SESSION_NAME"
    set +e
    if [ -f "$RESUME_FILE" ]; then
        LAST_ID=$(cat "$RESUME_FILE")
        echo "Resuming previous $SESSION_NAME session: $LAST_ID"
        claude --resume "$LAST_ID" --dangerously-skip-permissions --permission-mode bypassPermissions
    else
        echo "Starting fresh session for: $SESSION_NAME"
        claude --dangerously-skip-permissions --permission-mode bypassPermissions
    fi
    EXIT_CODE=$?
    set -e

    SESSION_LINE=$(tmux capture-pane -p 2>/dev/null | grep -oP "claude --resume [a-f0-9-]+" | tail -1)
    if [ -n "$SESSION_LINE" ]; then
        echo "$SESSION_LINE" | awk "{print \$3}" > "$RESUME_FILE"
        echo ""
        echo "--- Session saved. Next reconnect will auto-resume. ---"
    else
        echo ""
        echo "--- Claude exited (code: $EXIT_CODE) ---"
        echo "Type: claude --dangerously-skip-permissions"
        echo "to restart. Window stays open."
    fi

    echo "(shell alive)"
    while true; do
        read -p "$ " CMD
        if [ "$CMD" = "exit" ]; then
            echo "Window stays open. Use Ctrl-b d to detach."
        elif [ -n "$CMD" ]; then
            eval "$CMD" 2>&1 || true
        fi
    done
fi
