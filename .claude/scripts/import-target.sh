#!/usr/bin/env bash
set -euo pipefail

# import-target.sh — Download a target archive from Cloudflare R2 and extract it
# Uses r2-helper.mjs (Node) for all R2 operations — no env vars needed.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$(dirname "$SCRIPT_DIR")")"
TARGETS_DIR="$PROJECT_DIR/targets"
R2_HELPER="$SCRIPT_DIR/r2-helper.mjs"

MODE=""
TARGET=""
KEY=""
SEARCH_QUERY=""

usage() {
  cat <<EOF
Usage: import-target.sh [OPTIONS]

Options:
  -List                  List all available targets on R2
  -Search "<query>"      Search for a target
  -Target "<target>"     Import the named target (latest version)
  -Key "<key>"           Import a specific version (e.g. targets/matomo-20260604-213000.zip)
  -h, --help             Show this help

Examples:
  import-target.sh -List
  import-target.sh -Search "atlas"
  import-target.sh -Target "matomo"
  import-target.sh -Target "swissb" -Key "targets/swissb-20260604-213000.zip"
EOF
}

list_targets() {
  echo "Fetching target list from R2..."
  local keys
  keys=$(node "$R2_HELPER" list "targets/" 2>&1) || {
    echo "ERROR: Failed to list R2 bucket." >&2
    exit 1
  }

  echo ""
  printf "%-30s %8s\n" "TARGET" "VERSIONS"
  printf "%-30s %8s\n" "------------------------------" "--------"

  # Filter: only <name>-<YYYYMMDD>-<HHMMSS>.zip — skip manual/test files
  echo "$keys" \
    | grep -E '^targets/.+-[0-9]{8}-[0-9]{6}\.zip$' \
    | sed 's|targets/||' \
    | sed -E 's/-[0-9]{8}-[0-9]{6}\.zip$//' \
    | sort | uniq -c | sort -rn \
    | while read -r count name; do
        printf "%-30s %8s\n" "$name" "$count"
      done
}

search_target() {
  local query="$1"
  echo "Searching for: $query"
  echo ""

  local keys
  keys=$(node "$R2_HELPER" list "targets/" 2>&1) || {
    echo "ERROR: Failed to list R2 bucket." >&2
    exit 1
  }

  local matches
  matches=$(echo "$keys" | grep -E '^targets/.+-[0-9]{8}-[0-9]{6}\.zip$' | grep -i "$query" || true)

  if [[ -z "$matches" ]]; then
    echo "No targets matching \"$query\" found."
    return
  fi

  printf "%-30s  %-50s\n" "TARGET" "KEY"
  printf "%-30s  %-50s\n" "------------------------------" "--------------------------------------------------"
  echo "$matches" | sed 's|targets/||' | while read -r key; do
    name=$(echo "$key" | sed -E 's/-[0-9]{8}-[0-9]{6}\.zip$//')
    printf "%-30s  %-50s\n" "$name" "$key"
  done | sort -u -k1,1
}

import_target() {
  local target="$1"
  local key="${2:-}"

  # If no specific key, find latest
  if [[ -z "$key" ]]; then
    echo "Finding latest version of '$target'..."
    local keys
    keys=$(node "$R2_HELPER" list "targets/$target-" 2>&1) || {
      echo "ERROR: Failed to list R2 bucket." >&2
      exit 1
    }
    key=$(echo "$keys" | grep -E '\.zip$' | sort -r | head -1)
    if [[ -z "$key" ]]; then
      echo "ERROR: No export found for target '$target'." >&2
      echo "Run '/import-target --list' to see available targets." >&2
      exit 1
    fi
  fi

  echo "Downloading: $key"

  local archive="/tmp/${target}-import-$$.zip"
  local target_dir="$TARGETS_DIR/$target"

  node "$R2_HELPER" download "$key" "$archive" 2>&1 || {
    echo "ERROR: Download failed." >&2
    rm -f "$archive"
    exit 1
  }

  local size
  size=$(stat -c%s "$archive" 2>/dev/null || stat -f%z "$archive" 2>/dev/null || echo "0")
  echo "Downloaded: $(node -e "process.stdout.write((process.argv[1]/1048576).toFixed(1) + ' MB')" "$size")"

  # Backup existing target if present
  if [[ -d "$target_dir" ]]; then
    local backup="${target_dir}.backup-$(date +%Y%m%d-%H%M%S)"
    echo "Backing up existing: $target_dir -> $backup"
    mv "$target_dir" "$backup"
  fi

  # Extract
  echo "Extracting to $target_dir..."
  mkdir -p "$target_dir"
  unzip -q "$archive" -d "$TARGETS_DIR/"
  rm -f "$archive"

  echo ""
  echo "============================================"
  echo "  Import complete: $target"
  echo "============================================"
  echo "  Path: $target_dir"
  if [[ -d "$target_dir" ]]; then
    local file_count
    file_count=$(find "$target_dir" -type f | wc -l)
    echo "  Files: $file_count"
  fi
  echo ""
}

# Parse arguments
while [[ $# -gt 0 ]]; do
  case "$1" in
    -List)
      MODE="list"
      shift
      ;;
    -Search)
      MODE="search"
      SEARCH_QUERY="$2"
      shift 2
      ;;
    -Target)
      MODE="import"
      TARGET="$2"
      shift 2
      ;;
    -Key)
      KEY="$2"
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

# Dispatch
case "$MODE" in
  list)
    list_targets
    ;;
  search)
    if [[ -z "$SEARCH_QUERY" ]]; then
      echo "ERROR: -Search requires a query string."
      exit 1
    fi
    search_target "$SEARCH_QUERY"
    ;;
  import)
    if [[ -z "$TARGET" ]]; then
      echo "ERROR: -Target is required for import."
      exit 1
    fi
    import_target "$TARGET" "$KEY"
    ;;
  *)
    usage
    exit 1
    ;;
esac
