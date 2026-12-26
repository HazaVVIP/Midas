---
name: caido
description: GUNAKAN SKILL INI setiap kali membuat permintaan HTTP, memutar ulang permintaan, mencegat trafik, atau berinteraksi dengan proxy. Selalu utamakan Caido daripada curl/Python/requests untuk interaksi HTTP apa pun selama sesi bug bounty agar permintaan terlihat di history dan dapat digunakan untuk screenshot PoC.
---

# Skill Integrasi Caido

## Status Setup (macOS)
- `caido-mcp-server` — menghubungkan Claude Code ke Caido (binary Go: https://github.com/c0tton-fluff/caido-mcp-server)
- `caido-cli` (atau aplikasi desktop Caido) — menjalankan instance Caido lokal di `http://127.0.0.1:8080`
- `claude` — Claude Code CLI ✓
- Proxy Caido mendengarkan di `http://127.0.0.1:8080`

**Di mesin Midas saat ini (Linux, sudah beres):**
- Binary dibundel di `.claude/tools/bin/caido-mcp-server` (v4.8.0, MIT); `bash .claude/tools/setup-mcp.sh` menautkannya ke `~/.local/bin/caido-mcp-server`.
- Instance Caido = service systemd user `midas-caido` (`caido-cli --no-open --listen 127.0.0.1:8080 --data-path ~/.local/share/caido-cli-data`).
- Auth = **akun Caido Cloud (OAuth device flow)**; token tersimpan di `~/.caido-mcp/tokens`, jadi `caido-mcp-server serve` langsung autentik tanpa env token. **Guest mode tidak cukup** — guest tidak bisa membuat/memilih proyek dan proxy mengembalikan 500.
- Proyek shared `mudhaxk-shared` (id `28d15b80-b3fa-4520-9c3a-8f8141b3e26f`) sudah ada & terpilih.
- Caido MCP terdaftar di Hermes (`~/.hermes/config.yaml` `mcp_servers.caido`) dan `.mcp.json` (Claude Code, digenerate setup-mcp.sh).

**Instal server MCP (sekali, macOS arm64):**
```bash
# Option A — go install (lands in ~/go/bin; ensure that's on PATH)
go install github.com/c0tton-fluff/caido-mcp-server@latest
# Option B — download the prebuilt darwin-arm64 binary from the repo Releases page,
# chmod +x it, and move it onto your PATH (e.g. /usr/local/bin/caido-mcp-server).
```

**Auth MCP sekali jalan** (jalankan sekali per mesin; menyimpan kredensial):
```bash
caido-mcp-server login -u http://127.0.0.1:8080
# Alternatively, skip login by exporting a Caido personal access token:
#   export CAIDO_PAT="<token>"
```

**Config MCP proyek** — `hacking/.mcp.json`:
- `command`: `caido-mcp-server` (resolved from PATH)
- `args`: `["serve"]`
- `env.CAIDO_URL`: `http://127.0.0.1:8080` by default
- Claude Code memuat ini secara otomatis saat diluncurkan dari proyek `hacking/`

---

## Cap Output Inline (WAJIB — disiplin token)

Response Caido MCP (terutama `caido_send_request` dan `caido_get_request`) mengembalikan header + body penuh secara inline. Dalam sesi panjang ini terakumulasi cepat — 100+ panggilan Caido × body multi-KB = 200-500k token output inline yang hidup di riwayat percakapan selamanya.

**Aturan keras untuk response Caido apa pun dengan body > 2KB:**

1. Persist response penuh ke `_tmp/caido-<entryId>.json` (atau `_tmp/caido-<short-slug>.json` jika tidak ada entryId yang dikembalikan).
2. Kembalikan ke percakapan utama hanya:
```
{ "entryId": "<id>", "status": <code>, "contentType": "<type>", "bodySize": <bytes>, "summary": "<=200-char description of what the body contained>" }
```
3. Ketika konten body penuh dibutuhkan nanti, gunakan `Grep` atau `Read` terhadap file yang di-cache — jangan re-fetch via Caido.

**Kapan cap berlaku:**
- Response Caido tunggal APA PUN > 2KB.
- Urutan lebih dari 5 panggilan Caido dalam satu tick (cap masing-masing, bahkan yang kecil — mereka terakumulasi).

**Kapan tidak berlaku:**
- Response kecil (auth challenge, redirect, 204 kosong) — kembalikan inline seperti biasa.
- Pembuatan temuan Caido / listing sitemap — ini aman inline.

**Kenapa ini penting:** Aturan ini adalah penghemat token terbesar dalam sesi panjang per review optimasi token 2026-05-10. Melewatinya memakan sekitar 20% budget token sesi per ronde panjang.

---

## Sweep Massal & `caido_batch_send` (WAJIB — patologi sweep)

Sweep host/path adalah cara #1 sebuah sesi meledakkan budget konteksnya. `caido_batch_send` menggemakan **seluruh array `requests`-nya** ke transkrip — setiap string mentah `GET … HTTP/1.1\nHost:…` untuk setiap request di batch. Batch 40-request adalah puluhan KB boilerplate *per panggilan*; sweep ratusan-host lintas beberapa batch membanjiri jendela, membuat model macet, dan membunuh prompt cache 5-menit. Cap response di atas TIDAK menangkap ini — ini sisi **input**.

**Aturan untuk sweep apa pun yang lebih besar dari ~15 host:**

1. **Delegasikan ke subagent — selalu.** Thread induk tidak boleh menjalankan batch itu sendiri. Spawn subagent `general-purpose`, beri ia **path file** daftar-host (jangan pernah host inline), biarkan ia menjalankan batch di konteksnya sendiri, dan dapatkan kembali hanya daftar hit yang ringkas. I/O tool raksasa tetap di subagent dan mati bersamanya.
2. **Kembalikan hanya hit, ringkas.** Satu baris per hit yang benar-benar menarik: `host | path | status | <=120-char snippet`. Semua yang digerbang (401/403/404/redirect/5xx/timeout/health-only-200) **dihitung per-bucket, tidak didaftar**. Jangan pernah menempel array request atau body response penuh kembali ke induk.
3. **Daftar di disk, berikan path-nya.** Tulis kandidat ke `cache/endpoints/<sweep>.txt`; berikan subagent path itu. Jangan inline array 200-host ke prompt.
4. **Cap batch.** `requests` ≤ 25 per panggilan; `concurrency` ≤ 6; `bodyLimit` ≤ 200. Pada timeout massal, ulangi kegagalan **sekali** pada concurrency 3, lalu tandai "unreachable" dan lanjut — jangan pernah makan badai timeout berulang.
5. **Egress geo / DC-block → proxy residensial.** Sebagian besar `403`/`000`/timeout dari satu tranche berarti egress default (termasuk IP Jerman VPS) diblokir geo/ASN. `PROXY_CREDS` dan `PROXY_IP` sudah di-set — rutekan melalui proxy residensial AS:
- **curl recon (tercepat untuk liveness/path sweep):** `curl -x "http://$PROXY_CREDS@$PROXY_IP" <url>` — lalu bawa hanya hit-nya ke Caido.
- **Caido replay:** set upstream proxy Caido (Settings → Proxy → Upstream → `http://$PROXY_CREDS@$PROXY_IP`) agar MCP mengirim egress melaluinya.
Jangan buang menit pada retry timeout ketika proxy memperbaiki egress secara langsung.
6. **Berhenti pada gating seragam (gerbang sinyal).** Satu tranche penuh `401`/`403` adalah **sinyal sub-30%** — gerbang sinyal-minimum gagal, jadi ini kondisi **pivot**, bukan kondisi "spawn batch lain". Setelah tranche kembali seragam digerbang, berhenti sweep dan pivot (source review, pengujian terautentikasi, surface berbeda). Spec Swagger unauth yang endpoint datanya semua `401` adalah **info-disclosure OOS, bukan temuan** — catat sekali dan lanjut; jangan enumerasi saudara-saudaranya.

---

## Arsitektur Tier Fallback
Coba dalam urutan ini. Pindah ke tier berikutnya hanya jika yang sebelumnya gagal.

### Tier 1 — Caido MCP (diutamakan)
Claude Code mengontrol Caido langsung via `caido-mcp-server`. Tanpa copy-paste.

Aksi yang tersedia via MCP:
- Mengirim request melalui proxy
- Membuat sesi Replay dari file request yang disimpan
- Mencari HTTP history berdasarkan host/path/method
- Menambahkan temuan terkonfirmasi ke tab Findings Caido

### Tier 2 — proses desktop Caido lokal
Di mesin ini, `caido-cli` (atau aplikasi desktop Caido) menjalankan instance lokal. Jika belum berjalan, nyalakan manual:
```bash
# Start Caido locally without opening a new browser tab
caido-cli --no-open
# atau buka aplikasi Caido; pastikan listen di 127.0.0.1:8080
```

### Tier 3 — Caido GraphQL API (langsung)
Ketika Tier 1 dan 2 tidak mencakup aksinya:
- Endpoint: `http://127.0.0.1:8080/graphql`
- Gunakan untuk: otomasi kompleks, query history massal, pembuatan temuan terprogram

### Tier 4 — fallback curl
Ketika Caido tidak berjalan:
```powershell
# PowerShell
curl -s -X POST "https://target.com/api/endpoint" `
-H "Authorization: Bearer [REDACTED] `
-H "Content-Type: application/json" `
-d '{"key":"value"}'
```
**Catatan:** fallback curl berarti request TIDAK ada di history Caido. Catat ini di catatan sesi.

---

## Menyerahkan Request
Ketika diberikan request untuk dikerjakan:
- 2 baris teratas (Host + path) → temukan di history Caido via MCP
- Nama sesi Replay → gunakan sesi itu langsung via MCP
- Request mentah penuh → simpan ke `sessions\current\requests\name.txt`, replay via MCP atau GraphQL
- File di `sessions\[date]\requests\` → sudah disimpan, gunakan langsung

**Jangan minta pengguna menempel request mentah.** Tarik dari history Caido via MCP. Fallback ke request yang ditempel hanya jika Caido tidak dapat dijangkau.

---

## Caido sebagai Sumber Request (Alur Kerja Utama)
Saat memulai sesi perburuan atau analisis, tarik target dari trafik Caido alih-alih meminta input:

```
# Let Claude choose what to test from live traffic
Use Caido skill.
Search HTTP history for:
- authenticated endpoints (Authorization header present)
- user/account-scoped paths (user_id, account_id, org_id in path or body)
- state-changing operations (POST/PUT/PATCH/DELETE on user data)
Pick the 3 most promising and begin testing.
```

**Format referensi — berikan ini ke Claude alih-alih menempel request mentah:**

| Format | Contoh | Kapan digunakan |
|--------|---------|-------------|
| Nama sesi Replay | `caido-session:user-profile` | Anda menamai sesi di Caido |
| Host + path | `host:api.example.com path:/v1/user/{id}` | Referensi surface cepat |
| Request ID | `caido-id:12345` | Jika Caido mengekspos ID numerik |
| Pencarian history | `caido-search:Authorization POST /api/user` | Biarkan Claude menemukan request-nya |

Claude akan menarik request penuh, header, dan body dari Caido via MCP — tanpa copy-paste.

---

## Routing Notifikasi
Ketika sesuatu ditemukan, notifikasi pada level severity yang tepat. Jangan notifikasi pada setiap pengujian.

**Notifikasi pada:** lead (≥60% confidence), primitive (≥85%), finding (100%)
**Jangan notifikasi pada:** perbedaan status-only, noise, endpoint mati

Gunakan adapter lokal: `node .claude/tools/local/notify.mjs -Type finding|primitive|lead -Target <t> -Title "<judul>" -Severity P1 -File <slug> -Message "..."`. Default-nya menulis ke stdout (dan log lokal); webhook opsional hanya jika `NOTIFY_WEBHOOK_URL` di-set. Tidak ada hook eksternal yang perlu di-setup.

Struktur field yang disarankan:
```
finding   — severity, title, target, endpoint, caido_session
primitive — title, target, confidence, endpoint
lead      — title, target, confidence, endpoint
```

---

## Protokol Penyimpanan Replay
**Ini menggantikan replay_runner Python. Ikuti ini persis untuk setiap percobaan eksploit.**

### Struktur Folder per Rencana Eksploit
```
targets/[program]/sessions/[session-name]/replay/[plan-name]/
1-baseline-request.txt
1-baseline-response.txt
1-modified-request.txt
1-modified-response.txt
1-compare.md
2-baseline-request.txt
...
```

Setiap set bernomor = satu langkah serangan. Beri nomor berurutan (1, 2, 3...).

### Protokol Langkah-demi-Langkah

**1. Kirim request baseline** (request sah, tanpa modifikasi):
- Via Caido MCP (diutamakan) atau fallback curl
- Simpan teks request mentah ke `{n}-baseline-request.txt`
- Simpan teks response mentah ke `{n}-baseline-response.txt`

**2. Kirim request modifikasi** (payload serangan):
- Lakukan mutasi spesifik yang diuji (tukar user ID, tambah operator, ubah role, dll.)
- Simpan request modifikasi mentah ke `{n}-modified-request.txt`
- Simpan response modifikasi mentah ke `{n}-modified-response.txt`

**3. Tulis file compare** (`{n}-compare.md`):
```markdown
## Step {n} Compare — {short description}
Date: YYYY-MM-DD HH:MM

### Baseline
- Status: {code}
- Key fields: {relevant response fields}

### Modified
- Status: {code}
- Key fields: {relevant response fields}

### Diff Analysis
{What changed between baseline and modified. Be specific.}

### Verdict
- [ ] No signal
- [ ] Weak signal (note only)
- [x] Strong signal → promote to leads/
- [x] Confirmed gadget → promote to primitives/
- [x] Full PoC → promote to findings/

### Confidence: {0–100}%
{Reasoning for confidence level.}
```

**4. Auto-promote berdasarkan confidence:**
- Confidence ≥ 60%: tulis `leads/[slug].md`
- Confidence ≥ 85%: tulis `primitives/gadget-[slug].md`
- Confidence = 100% (PoC end-to-end direproduksi): tulis `findings/[slug].md` + tambahkan ke tab Findings Caido via MCP

### Helper PowerShell — Simpan Pasangan Request/Response
```powershell
# Save a raw HTTP request string to the replay folder
function Save-ReplayFile {
  param($SessionDir, $PlanName, $Step, $Type, $Content)
  $dir = Join-Path $SessionDir "replay\$PlanName"
  New-Item -ItemType Directory -Force $dir | Out-Null
  $Content | Out-File "$dir\$Step-$Type.txt" -Encoding utf8
}
# Usage:
# Save-ReplayFile "targets\doku\sessions\2026-04-21-auth" "resend-email-otp" 1 "baseline-request" $rawRequest
# Save-ReplayFile "targets\doku\sessions\2026-04-21-auth" "resend-email-otp" 1 "baseline-response" $rawResponse
```

### Kapan Melewati Protokol Penuh
Untuk pengecekan sinyal cepat ketika Anda belum pada lead terkonfirmasi, catatan satu baris di `notes/session-YYYY-MM-DD.md` sudah cukup. Penyimpanan replay penuh adalah untuk **lead terkonfirmasi ke atas** — jangan memberi overhead pada setiap request eksploratif.

---

## Dokumentasi PoC
Ketika temuan terkonfirmasi:
1. Pastikan setiap pasangan request/response yang relevan ada di folder replay (protokol di atas)
2. Pastikan request yang sama terlihat di history Caido untuk screenshot
3. Simpan sesi Caido Replay dengan nama deskriptif: `[bug-type]-[endpoint]-poc`
4. Tulis PoC di finding yang mereferensikan baik nama sesi Caido maupun path folder replay

## Tab Findings
Ketika temuan terkonfirmasi siap, tambahkan ke tab Findings Caido via MCP agar titik merah muncul untuk visibilitas segera.

## Aturan
- Selalu gunakan Caido untuk HTTP — bukan curl mentah, bukan Python — kecuali Caido tidak tersedia
- Browser harus di-proxy melalui `127.0.0.1:8080` setiap saat selama sesi
- Jika Caido tidak berjalan, nyalakan proses desktop lokal dulu sebelum pengujian apa pun
- Penyimpanan replay ditangani langsung oleh Claude — tidak perlu skrip Python
