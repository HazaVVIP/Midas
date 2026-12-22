---
description: Jalankan sesi dorking terstruktur terhadap target — Yandex-first, lalu Google/Bing. Menemukan subdomain, file terekspos, panel admin, kredensial, dan celah attack surface.
argument-hint: "[target slug or domain] [optional: focus area — subdomains|files|admin|credentials|api|errors|all]"
---

Muat skill dork: `Read .claude/skills/on-demand/dork/SKILL.md`

Lalu jalankan sesi dorking penuh terhadap: `$ARGUMENTS`

## Parse Argumen

**Langkah 1 — Resolve target:**

Parse token pertama dari `$ARGUMENTS` sebagai slug atau domain:

- Jika mengandung `.` dan terlihat seperti domain (mis. `target.com`, `app.target.com`) → gunakan langsung sebagai daftar domain
- Jika tidak, perlakukan sebagai **target slug** → `Read targets/[slug]/CLAUDE.md` dan ekstrak setiap domain/host yang tercantum di bawah `## In-Scope Assets` (strip `https://`, trailing slash, suffix path — simpan hostname polos saja). Ini menjadi daftar domain untuk sesi ini.
- Jika `$ARGUMENTS` kosong → `Glob targets/*/CLAUDE.md`, pilih file yang paling terakhir dimodifikasi, baca, ekstrak domain dengan cara yang sama.

**Langkah 2 — Ekstrak fokus:**
- Token terakhir dari `$ARGUMENTS`, jika cocok dengan salah satu: `subdomains|files|admin|credentials|api|errors|all` → gunakan sebagai area fokus
- Default: `all`

**Langkah 3 — Set path:**
- `TARGET_SLUG` = slug (nama folder di bawah `targets/`) — turunkan dari path CLAUDE.md, atau dari argumen jika berupa slug
- Semua catatan dan file output masuk ke `targets/[TARGET_SLUG]/notes/` bukan root repo `notes/`

## Pre-flight
1. Cetak daftar domain dan slug yang di-resolve sebelum memulai — konfirmasi terlihat benar
2. Periksa `targets/[TARGET_SLUG]/notes/dork-*.md` — muat hasil dork yang ada, lewati query yang sudah ditandai mati di dalamnya

## Rencana Eksekusi

### Fase 1 — Enumerasi Subdomain (Yandex `rhost`)
Jalankan sweep `rhost`:
- Wildcard penuh: `rhost:com.[target].*`
- Alfabet: `rhost:com.[target].a*` sampai `z*` (lewati huruf tanpa hit setelah 3 percobaan)
- Prefix umum: api, admin, dev, staging, internal, auth, beta, test, portal, dashboard, app, mail, cdn, assets

Catat setiap subdomain unik yang ditemukan. Ini adalah entri attack surface baru.

### Fase 2 — Paparan File (Yandex `mime` + `url`)
Jalankan secara berurutan — hentikan setiap kategori setelah hit pertama, catat, lanjut:
1. `site:[target] mime:xls` / `mime:xlsx` / `mime:pdf`
2. `site:[target] url:*.sql` / `url:*.bak` / `url:*.dump`
3. `site:[target] url:*.env` / `url:*.config` / `url:*.yaml`
4. `site:[target] url:*.log`

### Fase 3 — Panel Admin & Auth (Yandex `url`)
Jalankan:
- `site:[target] url:*/admin*`
- `site:[target] url:*/dashboard*`
- `site:[target] url:*/internal*`
- `site:[target] url:*/login*` / `url:*/signin*`
- `site:[target] url:*/swagger*` / `url:*/api-docs*`

### Fase 4 — Kredensial & Kebocoran Error
- `site:[target] "BEGIN RSA PRIVATE KEY"`
- `site:[target] "api_key"` / `"access_token"` / `"client_secret"`
- `site:[target] "Fatal error"` / `"stack trace"` / `"SQL syntax"`
- `site:[target] mime:pdf "password"` / `mime:xls "password"`

### Fase 5 — Kebocoran Pihak Ketiga (Google)
- `site:github.com "[target]" password`
- `site:github.com "[target]" secret`
- `site:pastebin.com "[target]"`
- `site:s3.amazonaws.com "[target]"`

## Override Area Fokus
Jika fokus = `subdomains` → jalankan Fase 1 saja (secara menyeluruh)
Jika fokus = `files` → jalankan Fase 2 saja
Jika fokus = `admin` → jalankan Fase 3 saja
Jika fokus = `credentials` → jalankan Fase 4 + Fase 5
Jika fokus = `api` → jalankan Fase 3 (subset swagger/api-docs) + Fase 5 github saja
Jika fokus = `errors` → jalankan Fase 4 (subset error) saja
Jika fokus = `all` → jalankan semua fase

## Skoring Per Hit
Terapkan skoring sinyal dari CLAUDE.md ke setiap hit:
- Directory listing terekspos → 80%+ → leads/
- File .env atau config dengan key nyata → 95%+ → findings/ segera + Discord
- Subdomain baru (tidak di dokumen scope) → 60% → leads/ + tambahkan ke attack surface
- Panel admin ditemukan, dapat diakses → 75% → leads/ + eskalasi
- Kredensial di GitHub → 90%+ → findings/ segera + Discord

## Output
Setelah semua fase selesai, tulis `targets/[TARGET_SLUG]/notes/dork-[YYYY-MM-DD].md` dengan:
```
# Dork Session — [target] — [date]

## New Subdomains
- [list]

## Exposed Files
- [url] | [type] | [signal%]

## Admin/Auth Panels
- [url] | [accessible? y/n] | [signal%]

## Credential Leaks
- [url] | [type] | [signal%]

## Third-Party Leaks
- [url] | [platform] | [signal%]

## Dead Queries (no hits)
- [query list — skip these next session]
```

Kirim ping Discord jika ada sinyal ≥60% ditemukan:
```bash
curl -s -X POST "[REDACTED-WEBHOOK-URL]" \
-H "Content-Type: application/json" \
-d "{\"content\": \"[Dork] [TARGET] — [N] hits ≥60%: [brief summary]\"}"
```
