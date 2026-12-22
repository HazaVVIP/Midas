#!/bin/bash
# Refresh the cached Bugcrowd VRT JSON + flat markdown reference.
# Run this whenever it's been > 90 days since last refresh, or when an updated VRT release
# is announced at https://github.com/bugcrowd/vulnerability-rating-taxonomy/releases.
#
# Usage:
#   bash .claude/references/refresh-vrt.sh
#
# Outputs:
#   .claude/references/bugcrowd-vrt.json       (raw VRT JSON, ~95KB)
#   .claude/references/bugcrowd-vrt-flat.md    (flat path → priority table, ~25KB)

set -e
cd "$(dirname "$0")/../.."

JSON_PATH=".claude/references/bugcrowd-vrt.json"
MD_PATH=".claude/references/bugcrowd-vrt-flat.md"

echo "Fetching latest VRT JSON..."
curl -s -o "$JSON_PATH" "https://raw.githubusercontent.com/bugcrowd/vulnerability-rating-taxonomy/master/vulnerability-rating-taxonomy.json" --max-time 30 -w "Status: %{http_code} Size: %{size_download} bytes\n"

if [ ! -s "$JSON_PATH" ]; then
  echo "ERROR: Failed to fetch VRT JSON"
  exit 1
fi

echo "Converting to flat markdown table..."
node -e '
const fs=require("fs");
const v=JSON.parse(fs.readFileSync("'$JSON_PATH'","utf8"));
const releaseDate=v.metadata?.release_date||"unknown";
const today=new Date().toISOString().slice(0,10);
const lines=[];
lines.push("# Bugcrowd VRT Reference (cached)");
lines.push("");
lines.push("**Source:** https://github.com/bugcrowd/vulnerability-rating-taxonomy");
lines.push("**Release date (per VRT metadata):** "+releaseDate);
lines.push("**Cached locally on:** "+today);
lines.push("");
lines.push("Refresh with: `bash .claude/references/refresh-vrt.sh` (refreshes both JSON + flat MD).");
lines.push("");
lines.push("Bugcrowd updates this taxonomy periodically. Re-fetch if more than 90 days have passed since cached date.");
lines.push("");
lines.push("---");
lines.push("");
lines.push("## How to use");
lines.push("");
lines.push("Before claiming ANY severity P1-P4 on a finding, grep this file for the bug class:");
lines.push("```bash");
lines.push("grep -E \"(stack_trace|cross_origin_resource_sharing|subdomain_takeover|internal_ip_disclosure|YOUR_BUG_CLASS)\" .claude/references/bugcrowd-vrt-flat.md");
lines.push("```");
lines.push("If the matched VRT path has a lower priority than what you intended to claim, **downgrade your finding** to match VRT.");
lines.push("");
lines.push("If the VRT path priority is `varies` (null in JSON), the priority depends on impact context. Use Bugcrowd VRT contextual guidance: usually P5 for public-data/no-auth-chain, P3 for sensitive-data-with-auth-chain, P2 for proven cross-origin auth bypass.");
lines.push("");
lines.push("---");
lines.push("");
lines.push("## Flat path → priority table (alphabetical)");
lines.push("");
lines.push("| Path | Priority | CVSS Notes |");
lines.push("|------|----------|------------|");

const rows=[];
function walk(node, path) {
  const id = node.id || "";
  const fullPath = path ? path + "." + id : id;
  if ("priority" in node) {
    const prio = node.priority === null ? "varies" : "P" + node.priority;
    const notes = node.cvss_v3 ? "CVSS: " + node.cvss_v3 : "";
    rows.push("| `" + fullPath + "` | " + prio + " | " + notes + " |");
  }
  if (Array.isArray(node.children)) {
    for (const child of node.children) walk(child, fullPath);
  }
}
if (Array.isArray(v.content)) for (const top of v.content) walk(top, "");
rows.sort();
for (const r of rows) lines.push(r);

fs.writeFileSync("'$MD_PATH'", lines.join("\n"));
console.log("Wrote",lines.length,"lines ("+rows.length+" VRT entries)");
'

echo ""
echo "Refresh complete."
echo "  JSON: $JSON_PATH"
echo "  MD:   $MD_PATH"
