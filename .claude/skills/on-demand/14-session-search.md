---
name: session-search
description: GUNAKAN SKILL INI ketika diminta menemukan sesuatu dari sesi sebelumnya — sebuah token, endpoint, percakapan tentang suatu teknik, temuan sebelumnya, atau konteks apa pun dari pekerjaan sebelumnya. Menggunakan ripgrep di seluruh log sesi Claude.
---

# Pencarian Sesi

## Tujuan
Cari di seluruh log sesi Claude Code sebelumnya untuk memulihkan:
- Token API atau kredensial yang digunakan di sesi sebelumnya
- Percakapan sebelumnya tentang teknik atau target spesifik
- Temuan atau primitif sebelumnya dari sesi lebih awal
- Perintah atau payload yang digunakan sebelumnya

## Lokasi Log Sesi
Claude Code menyimpan log sesi secara lokal. Lokasi per platform:

```
Windows:
%APPDATA%\Claude\projects\
%APPDATA%\Roaming\Claude\projects\
C:\Users\[USERNAME]\.claude\projects\

Mac:
~/Library/Application Support/Claude/projects/
~/.claude/projects/

Linux:
~/.claude/projects/
~/.config/claude/projects/
```

Temukan semua file sesi:
```bash
# Mac / Linux
find ~ -name "*.jsonl" -path "*/claude/*" 2>/dev/null
find ~ -name "*.jsonl" -path "*/.claude/*" 2>/dev/null

# Windows PowerShell
Get-ChildItem -Recurse -Filter "*.jsonl" "$env:APPDATA\Claude" -ErrorAction SilentlyContinue
Get-ChildItem -Recurse -Filter "*.jsonl" "$env:USERPROFILE\.claude" -ErrorAction SilentlyContinue
```

---

## Perintah Pencarian

### Menemukan token atau kredensial dari sesi sebelumnya
```bash
# Mac / Linux
rg -i "bearer|api.key|api_key|token|authorization" ~/.claude/projects/

# Windows PowerShell (ripgrep works the same on Windows)
rg -i "bearer|api.key|api_key|token|authorization" "$env:APPDATA\Claude\projects"
rg -i "bearer|api.key|api_key|token|authorization" "$env:USERPROFILE\.claude\projects"
```

### Menemukan program atau target spesifik
```bash
# Mac / Linux
rg -i "bugcrowd|intigriti|yeswehack|hackerone|target.com" ~/.claude/projects/

# Windows PowerShell
rg -i "bugcrowd|intigriti|target.com" "$env:APPDATA\Claude\projects"
```

### Menemukan temuan sebelumnya
```bash
# Mac / Linux
rg -i "confirmed|gadget|finding|P1|P2|ATO|account takeov" ~/.claude/projects/

# Windows PowerShell
rg -i "confirmed|gadget|finding|P1|P2|ATO" "$env:APPDATA\Claude\projects"
```

### Pencarian full-text dengan konteks (bekerja di semua platform)
```bash
# Show 3 lines of context around each match
rg -i "search term" ~/.claude/projects/ -C 3                    # Mac/Linux
rg -i "search term" "$env:APPDATA\Claude\projects" -C 3         # Windows
```

---

## Wrapper Pencarian Cepat

**Mac / Linux** — simpan sebagai `~/bin/ss` dan `chmod +x ~/bin/ss`:
```bash
#!/bin/bash
rg -i "$1" ~/.claude/projects/ -C 2 2>/dev/null
```
Penggunaan: `ss "hacker1 api token"`

**Windows PowerShell** — tambahkan ke `$PROFILE` Anda:
```powershell
function ss($term) {
  rg -i $term "$env:APPDATA\Claude\projects" -C 2
  rg -i $term "$env:USERPROFILE\.claude\projects" -C 2 2>$null
}
```
Penggunaan: `ss "target.com api token"`

---

## Juga Cari Folder Target Anda
Jangan lupa — temuan, primitif, dan catatan juga disimpan secara lokal:

```bash
# Mac / Linux
rg -i "search term" ~/hacking/targets/ -C 2

# Windows PowerShell
rg -i "search term" "$env:USERPROFILE\hacking\targets" -C 2
```

---

## Kapan Menggunakan Ini
- "Saya memakai token API minggu lalu, temukan itu"
- "Saya sedang mengerjakan [target] beberapa hari lalu, apa yang saya temukan?"
- "Temukan percakapan parser YAML dari sesi terakhir"
- "Payload apa yang saya gunakan untuk serangan JWT confusion?"
- "Apakah saya sudah menguji endpoint ini pada target ini?"

---

## Pencarian Berbasis Tag (File Terstruktur dengan YAML Front-Matter)

Jika catatan Anda menggunakan sistem tag dari `02-note-structure.md`, gunakan pencarian terstruktur ini alih-alih grep full-text:

```bash
# Find all auth-related primitives across all targets
rg "class: auth" ~/hacking/targets/ -l  # list matching files

# Find all chain-potential gadgets
rg "chain_potential: true" ~/hacking/targets/primitives/

# Find all confirmed IDORs
rg "class: idor" ~/hacking/targets/ | rg "confidence: (85|100)"

# Find all gadgets with tag "email-change"
rg "email-change" ~/hacking/targets/primitives/

# Find everything tagged "payments" across all targets
rg "tags:.*payments" ~/hacking/targets/

# Find active leads for current target
rg "status: active" ~/hacking/targets/[program]/leads/
```

### Penggunaan Ulang Pola Lintas-Target
Ketika sebuah chain berhasil pada satu program, temukan secara instan untuk diterapkan ke target baru:

```bash
# Find all chains that involved email-change IDOR
rg "email-change" ~/hacking/targets/ --include="*.md" -l | xargs grep -l "chain_with"

# Find all P1s you've submitted
rg "severity: P1" ~/hacking/targets/ --include="*.md" | rg "status: submitted"

# Find all tested endpoints with result: confirmed (for pattern matching)
cat ~/hacking/targets/*/cache/tested-endpoints.jsonl | python3 -c "
import sys, json
for line in sys.stdin:
  e = json.loads(line)
  if e.get('result') == 'confirmed':
    print(e['method'], e['path'], e['signal'])
    "
    ```
