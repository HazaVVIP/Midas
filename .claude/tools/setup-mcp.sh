#!/usr/bin/env bash
# setup-mcp.sh — provision Midas MCP servers (Caido MCP + browser MCPs).
#
# Automates as much as possible on a fresh machine:
#   1. caido-mcp-server  (bundled at .claude/tools/bin/, MIT) -> ~/.local/bin
#   2. Playwright engines (chromium + webkit) + webkit host-lib fallback (user-space)
#   3. foxhound-mcp npm package + Firefox addon + dedicated profile
#   4. systemd --user units: midas-caido (127.0.0.1:8080), midas-foxhound-firefox,
#      midas-foxhound-hub (ws 9339)
#   5. .mcp.json (Claude Code style) with all browser/Caido servers
#
# Everything manual that remains is printed at the end (Caido OAuth login, FOXHOUND_SECRET).
#
# Usage:  bash .claude/tools/setup-mcp.sh
# Safe to re-run (idempotent).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BIN="$HOME/.local/bin"
CAIDO_VER="v4.8.0"
FOX_VER="1.0.4"
FOX_XPI_URL="https://addons.mozilla.org/firefox/downloads/latest/foxhound-mcp/addon-3006719-latest.xpi"
mkdir -p "$BIN"

log() { printf '\n== %s\n' "$*"; }

# ---------------------------------------------------------------- 1. caido-mcp-server
log "caido-mcp-server"
if [ -x "$ROOT/.claude/tools/bin/caido-mcp-server" ]; then
  ln -sf "$ROOT/.claude/tools/bin/caido-mcp-server" "$BIN/caido-mcp-server"
else
  curl -fsSL -o "$BIN/caido-mcp-server" \
    "https://github.com/c0tton-fluff/caido-mcp-server/releases/download/${CAIDO_VER}/caido-mcp-server-linux-amd64"
  chmod +x "$BIN/caido-mcp-server"
fi
"$BIN/caido-mcp-server" --version || true

# ---------------------------------------------------------------- 2. Playwright engines
log "Playwright engines (chromium + webkit)"
npx -y @playwright/mcp@latest install-browser chrome-for-testing webkit >/dev/null 2>&1 \
  || npx -y playwright@latest install chromium webkit || true

# WebKit from Ubuntu 24.04 needs libicu74 + libjpeg.so.8. On Debian/Parrot these are
# missing; extract the Ubuntu debs into a user-space dir and drop the libs into the
# Playwright WebKit bundles (their launcher only searches its own dirs).
if ! ldconfig -p 2>/dev/null | grep -q 'libicudata.so.74'; then
  log "webkit host libs (user-space fallback)"
  DEPS="$HOME/.local/lib/webkit-deps"
  SRC="$DEPS/usr/lib/x86_64-linux-gnu"
  mkdir -p "$SRC"
  TMP="$(mktemp -d)"
  curl -fsSL -o "$TMP/icu.deb"  "http://ftp.osuosl.org/pub/ubuntu/pool/main/i/icu/libicu74_74.2-1ubuntu3.3_amd64.deb" || true
  curl -fsSL -o "$TMP/jpeg.deb" "http://ftp.osuosl.org/pub/ubuntu/pool/main/libj/libjpeg-turbo/libjpeg-turbo8_2.1.5-4ubuntu4_amd64.deb" || true
  for d in "$TMP"/*.deb; do [ -f "$d" ] && dpkg-deb -x "$d" "$DEPS" || true; done
  rm -rf "$TMP"
  for W in "$HOME"/.cache/ms-playwright/webkit-*/minibrowser-wpe "$HOME"/.cache/ms-playwright/webkit-*/minibrowser-gtk; do
    [ -d "$W" ] || continue
    [ -d "$W/sys/lib" ] && cp -n "$SRC"/libicu*.so.74* "$SRC"/libjpeg.so.8* "$W/sys/lib/" 2>/dev/null || true
    [ -d "$W/lib" ]     && cp -n "$SRC"/libicu*.so.74* "$SRC"/libjpeg.so.8* "$W/lib/"     2>/dev/null || true
  done
fi

# ---------------------------------------------------------------- 3. FoxHound MCP + addon
log "FoxHound MCP + Firefox addon"
FX="$HOME/.local/lib/foxhound"
mkdir -p "$FX"
if [ ! -d "$FX/node_modules/foxhound-mcp" ]; then
  (cd "$FX" && npm init -y >/dev/null 2>&1 && npm install "foxhound-mcp@${FOX_VER}" >/dev/null 2>&1) || true
fi
PROF="$HOME/.foxhound-profile"
mkdir -p "$PROF/extensions"
if [ ! -f "$PROF/extensions/foxhound@amrelsagaei.com.xpi" ]; then
  curl -fsSL -o "$PROF/extensions/foxhound@amrelsagaei.com.xpi" "$FOX_XPI_URL" || true
fi
cat > "$PROF/user.js" <<'EOF'
user_pref("extensions.autoDisableScopes", 0);
user_pref("extensions.enabledScopes", 15);
user_pref("privacy.userContext.enabled", true);
user_pref("privacy.userContext.ui.enabled", true);
user_pref("browser.shell.checkDefaultBrowser", false);
user_pref("browser.aboutwelcome.enabled", false);
user_pref("marionette.port", 2828);
EOF

# ---------------------------------------------------------------- 4. systemd user units
if systemctl --user status >/dev/null 2>&1; then
  log "systemd user units"
  U="$HOME/.config/systemd/user"
  mkdir -p "$U"
  cat > "$U/midas-caido.service" <<EOF
[Unit]
Description=Midas Caido proxy (caido-cli) on 127.0.0.1:8080
After=network.target

[Service]
Type=simple
ExecStart=/usr/bin/caido-cli --no-open --listen 127.0.0.1:8080 --data-path $HOME/.local/share/caido-cli-data
Restart=on-failure
RestartSec=3

[Install]
WantedBy=default.target
EOF
  cat > "$U/midas-foxhound-firefox.service" <<EOF
[Unit]
Description=Midas FoxHound Firefox (headless, dedicated profile)
After=network.target

[Service]
Type=simple
ExecStart=/usr/bin/firefox --headless -remote-allow-system-access -profile $PROF about:blank
Restart=on-failure
RestartSec=3
KillMode=process

[Install]
WantedBy=default.target
EOF
  cat > "$U/midas-foxhound-hub.service" <<EOF
[Unit]
Description=Midas FoxHound MCP hub (ws 9339)
After=network.target midas-foxhound-firefox.service
Wants=midas-foxhound-firefox.service

[Service]
Type=simple
Environment=FOXHOUND_PORT=9339
EnvironmentFile=$HOME/.foxhound/foxhound.env
ExecStart=/usr/bin/node $FX/node_modules/foxhound-mcp/dist/foxhound.cjs
Restart=on-failure
RestartSec=3

[Install]
WantedBy=default.target
EOF
  systemctl --user daemon-reload
  systemctl --user enable --now midas-caido.service midas-foxhound-firefox.service 2>/dev/null || true
  [ -f "$HOME/.foxhound/foxhound.env" ] && systemctl --user enable --now midas-foxhound-hub.service 2>/dev/null || true
fi

# ---------------------------------------------------------------- 5. .mcp.json (Claude Code)
log ".mcp.json"
PW_CHROME="$(ls -d "$HOME"/.cache/ms-playwright/chromium-*/chrome-linux64/chrome 2>/dev/null | tail -1 || true)"
cat > "$ROOT/.mcp.json" <<EOF
{
  "mcpServers": {
    "caido": {
      "command": "$BIN/caido-mcp-server",
      "args": ["serve"],
      "env": { "CAIDO_URL": "http://127.0.0.1:8080" }
    },
    "playwright-chromium": {
      "command": "npx",
      "args": ["-y", "@playwright/mcp@latest", "--browser", "chromium", "--headless", "--isolated"]
    },
    "playwright-chromium-b": {
      "command": "npx",
      "args": ["-y", "@playwright/mcp@latest", "--browser", "chromium", "--headless", "--isolated"]
    },
    "playwright-webkit": {
      "command": "npx",
      "args": ["-y", "@playwright/mcp@latest", "--browser", "webkit", "--headless", "--ignore-https-errors", "--isolated"],
      "env": { "PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS": "1" }
    },
    "chrome-devtools": {
      "command": "npx",
      "args": ["-y", "chrome-devtools-mcp@latest", "--headless", "--isolated", "--acceptInsecureCerts",
               "--executablePath", "${PW_CHROME:-}", "--chromeArg=--no-sandbox"]
    },
    "foxhound": {
      "command": "node",
      "args": ["$FX/node_modules/foxhound-mcp/dist/foxhound.cjs"],
      "env": { "FOXHOUND_SECRET": "\${FOXHOUND_SECRET}", "FOXHOUND_PORT": "9339" }
    }
  }
}
EOF

cat <<'DONE'

============================================================
Manual tail (cannot be fully automated):
 1. Caido login (one-time, OAuth device flow):
    CAIDO_URL=http://127.0.0.1:8080 ~/.local/bin/caido-mcp-server login
    -> open the printed https://dashboard.caido.io/#/consent?user_code=... URL,
       sign in (or create an account), Allow.
 2. FOXHOUND_SECRET (one-time):
    Start Firefox once with the dedicated profile, open the FoxHound addon popup/options,
    copy the secret; save it:
      mkdir -p ~/.foxhound && printf 'FOXHOUND_SECRET=<secret>\nFOXHOUND_PORT=9339\n' > ~/.foxhound/foxhound.env
      chmod 600 ~/.foxhound/foxhound.env
      systemctl --user enable --now midas-foxhound-hub.service
    (also export FOXHOUND_SECRET in your MCP client env, e.g. ~/.hermes/.env)
 3. Hermes (not Claude Code): register the same servers via config.yaml mcp_servers
    or the manage_connections tool; .mcp.json is only read by Claude Code.
============================================================
DONE
