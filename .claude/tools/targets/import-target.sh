#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/../../.." && pwd)"
TARGETS_DIR="$PROJECT_DIR/targets"
STAGE_ROOT="$PROJECT_DIR/_tmp"
TARGET=""
ARCHIVE=""

usage() {
  printf 'Usage: import-target.sh -Target <name> -Archive <path>\n'
}

while (($#)); do
  case "$1" in
    -Target)
      (($# >= 2)) || { usage >&2; exit 2; }
      TARGET="$2"
      shift 2
      ;;
    -Archive)
      (($# >= 2)) || { usage >&2; exit 2; }
      ARCHIVE="$2"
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
if [[ -z "$ARCHIVE" || ! -f "$ARCHIVE" ]]; then
  printf 'Archive file not found; supply -Archive <path>.\n' >&2
  exit 1
fi
if [[ -e "$TARGETS_DIR/$TARGET" || -L "$TARGETS_DIR/$TARGET" ]]; then
  printf 'Refusing to overwrite existing target: %s\n' "$TARGETS_DIR/$TARGET" >&2
  exit 1
fi

tar -tzf "$ARCHIVE" >/dev/null
while IFS= read -r entry; do
  entry="${entry#./}"
  if [[ "$entry" == /* || "$entry" == *"/../"* || "$entry" == ../* || "$entry" == */.. ]]; then
    printf 'Unsafe archive path: %s\n' "$entry" >&2
    exit 1
  fi
  if [[ "$entry" != "$TARGET" && "$entry" != "$TARGET/"* ]]; then
    printf 'Archive must contain only the target directory %s; found: %s\n' "$TARGET" "$entry" >&2
    exit 1
  fi
done < <(tar -tzf "$ARCHIVE")

if ! tar -tvzf "$ARCHIVE" | awk 'substr($0, 1, 1) != "-" && substr($0, 1, 1) != "d" { exit 1 }'; then
  printf 'Archive contains links or special files; refusing import.\n' >&2
  exit 1
fi

mkdir -p "$TARGETS_DIR" "$STAGE_ROOT"
STAGE="$(mktemp -d "$STAGE_ROOT/target-import.XXXXXX")"
trap 'rm -rf -- "$STAGE"' EXIT
tar -xzf "$ARCHIVE" -C "$STAGE"
if [[ ! -d "$STAGE/$TARGET" ]]; then
  printf 'Archive does not contain target directory %s.\n' "$TARGET" >&2
  exit 1
fi
mv -- "$STAGE/$TARGET" "$TARGETS_DIR/$TARGET"
printf 'Imported target to: %s\n' "$TARGETS_DIR/$TARGET"
