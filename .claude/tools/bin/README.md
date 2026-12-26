# Bundled third-party binary — caido-mcp-server

- File: `caido-mcp-server` (Linux x86_64)
- Version: v4.8.0
- Upstream: https://github.com/c0tton-fluff/caido-mcp-server
- License: MIT (see upstream repository)
- SHA256: `3ada8154fbeba24b78f8ccc7fe78150363e843474961daf28880cca8252e2e6f`
- Purpose: MCP server that gives agents access to Caido proxy history, Replay, findings, scopes, etc.
- Bundled so a fresh Midas checkout can register the Caido MCP server without downloading it first
  (`.claude/tools/setup-mcp.sh` symlinks it into `~/.local/bin/caido-mcp-server`).
- Replace with a newer upstream release when upgrading; update the SHA256 above.
