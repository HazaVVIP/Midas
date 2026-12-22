#!/usr/bin/env bash
set -euo pipefail

# export-target.sh — Compress a target directory and upload to Cloudflare R2
# Uses r2-helper.mjs (Node) for all R2 operations — no env vars needed.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$(dirname "$SCRIPT_DIR")")"
TARGETS_DIR="$PROJECT_DIR/targets"
R2_HELPER="$SCRIPT_DIR/r2-helper.mjs"

TARGET=""

usage() {
  cat <<EOF
Usage: export-target.sh -Target "<target>"

Export a target directory to Cloudflare R2 as a compressed archive.

Options:
  -Target "<target>"   The target to export (name under targets/)
  -h, --help           Show this help
EOF
}

export_target() {
  local target="$1"
  local target_dir="$TARGETS_DIR/$target"

  if [[ ! -d "$target_dir" ]]; then
    echo "ERROR: Target directory not found: $target_dir" >&2
    echo "Available targets:" >&2
    ls -1 "$TARGETS_DIR" 2>/dev/null || echo "  (none)" >&2
    exit 1
  fi

  local timestamp
  timestamp=$(date +%Y%m%d-%H%M%S)
  local archive_name="${target}-${timestamp}.zip"
  local archive_path="/tmp/${archive_name}"
  local r2_key="targets/${archive_name}"

  echo "Compressing $target_dir..."
  echo "  -> $archive_path"

  cd "$TARGETS_DIR" && zip -r "$archive_path" "$target"

  local size
  size=$(stat -c%s "$archive_path" 2>/dev/null || stat -f%z "$archive_path" 2>/dev/null || echo "0")
  echo "  Archive: $(node -e "process.stdout.write((process.argv[1]/1048576).toFixed(1) + ' MB')" "$size")"

  echo "Uploading to R2: $r2_key"

  node "$R2_HELPER" upload "$archive_path" "$r2_key" 2>&1 || {
    echo "ERROR: Upload failed." >&2
    rm -f "$archive_path"
    exit 1
  }

  rm -f "$archive_path"

  echo ""
  echo "============================================"
  echo "  Export complete!"
  echo "============================================"
  echo ""
  echo "  Share this identifier:"
  echo "    $r2_key"
  echo ""
  echo "  Team members can import with:"
  echo "    /import-target $target --key $r2_key"
  echo "  Or just (gets latest version):"
  echo "    /import-target $target"
  echo ""
}

# Parse arguments
while [[ $# -gt 0 ]]; do
  case "$1" in
    -Target)
      TARGET="$2"
      shift 2
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "Unknown option: $1"
      usage
      exit 1
      ;;
  esac
done

if [[ -z "$TARGET" ]]; then
  echo "ERROR: -Target is required."
  usage
  exit 1
fi

export_target "$TARGET"
