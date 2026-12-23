#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/../../.." && pwd)"
TARGETS_DIR="$PROJECT_DIR/targets"
ARCHIVE_DIR="$PROJECT_DIR/_tmp/target-archives"
TARGET=""

usage() {
  printf 'Usage: export-target.sh -Target <name>\n'
}

while (($#)); do
  case "$1" in
    -Target)
      (($# >= 2)) || { usage >&2; exit 2; }
      TARGET="$2"
      shift 2
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      printf 'Unknown option: %s\n' "$1" >&2
      usage >&2
      exit 2
      ;;
  esac
done

if [[ ! "$TARGET" =~ ^[A-Za-z0-9][A-Za-z0-9._-]*$ || "$TARGET" == "." || "$TARGET" == ".." ]]; then
  printf 'Invalid target name.\n' >&2
  exit 2
fi

if [[ ! -d "$TARGETS_DIR/$TARGET" ]]; then
  printf 'Target directory not found: %s\n' "$TARGETS_DIR/$TARGET" >&2
  exit 1
fi

mkdir -p "$ARCHIVE_DIR"
ARCHIVE="$ARCHIVE_DIR/${TARGET}-$(date +%Y%m%d-%H%M%S).tar.gz"
tar -czf "$ARCHIVE" -C "$TARGETS_DIR" "$TARGET"
printf 'Archive created: %s\n' "$ARCHIVE"
