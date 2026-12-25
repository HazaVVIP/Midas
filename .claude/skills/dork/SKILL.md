---
name: dork
description: Skill OSINT dorking untuk recon bug bounty — CT-first (rapiddns/crt.sh) untuk subdomain, Yandex/Google/Bing untuk file/panel/kredensial. Mencakup enumerasi subdomain, file terpapar, panel admin, kebocoran data sensitif, file konfigurasi, endpoint API, panel login, dan file backup. Muat di awal sesi recon mana pun.
---

# Skill Dork — Recon OSINT CT-First

## Kapan Dimuat
- Awal recon pada target baru mana pun
- Memperluas attack surface setelah recon JS mencapai plateau
- Mencari file terpapar, panel admin, subdomain, atau kredensial bocor
- Mengisi celah ketika cakupan history Caido tipis

---

## Langkah 0 — Probe Keterjangkauan (lakukan ini dulu)

Sebelum menjalankan query search-engine apa pun, probe satu URL di setiap engine untuk memastikan engine tersebut dapat dijangkau dari harness ini. Search engine sering memberi CAPTCHA atau rate-limit pada WebFetch. **Jangan buang 50 query untuk menemukan bahwa engine diblokir pada query pertama.**

| Engine | URL probe | Diharapkan jika dapat dijangkau |
|---|---|---|
| Yandex | `https://yandex.com/search/?text=test` | halaman hasil, bukan CAPTCHA |
| Google | `https://www.google.com/search?q=test` | halaman hasil, bukan 429 / consent wall |
| Bing | `https://www.bing.com/search?q=test` | halaman hasil |

Jika engine mengembalikan CAPTCHA / consent / 429 / quota wall — **lewati engine tersebut untuk sesi ini**, dan andalkan sumber CT + query manual. Jangan terus mencoba ulang.

---

## Jalan Buntu yang Diketahui (per 2026-05)

Ini adalah batas tingkat harness yang terkonfirmasi — jangan buang panggilan untuk mencoba ulang:

- **`web.archive.org`** — Wayback CDX API dan situs utama diblokir harness pada WebFetch. Gunakan tool Go (gau, waybackurls) secara native, atau lewati Wayback sepenuhnya.
- **GitHub Code Search API** (`api.github.com/search/code`) — mengembalikan **401 tanpa autentikasi**. Butuh PAT di env (`GITHUB_TOKEN`). Lihat skill `github-leak-hunt`.
- **crt.sh** — frontend + JSON API bersifat intermiten (502, timeout). Gunakan rapiddns.io sebagai primer; crt.sh sebagai sekunder.
- **Scrape langsung Yandex/Google via WebFetch** — membakar ~30 panggilan sebelum quota wall. Gunakan hemat, burst satu query.
- **Tool WebSearch** — menolak operator `site:` dengan sintaks boolean (`OR`, `-`).

---

## Fase 1 — Enumerasi Subdomain (CT-first, BUKAN Yandex)

Operator `rhost` Yandex bagus secara teori, tetapi dalam praktik WebFetch kena CAPTCHA. **Enumerasi berbasis CT lebih cepat, lebih lengkap, dan lebih andal.** Gunakan rantai fallback ini:

1. **rapiddns.io** (paling andal) — `https://rapiddns.io/subdomain/TARGET.com?full=1`
2. **crt.sh JSON** — `https://crt.sh/?q=TARGET.com&output=json`
3. **anubisdb.com** (jldc.me mengalihkan ke sini) — `https://anubisdb.com/anubis/subdomains/TARGET.com`
4. **hackertarget hostsearch** — `https://api.hackertarget.com/hostsearch/?q=TARGET.com`

Untuk alur kerja skill lengkap + parsing, muat `ct-enum`:
```
Read .claude/skills/ct-enum/SKILL.md
```

Jika Yandex DAPAT dijangkau (Langkah 0 terkonfirmasi), tambahkan query `rhost` — tetapi jangan pernah sebagai primer.

---

## Referensi Operator Yandex

Yandex adalah engine prioritas untuk dorking — cakupan subdomain superior via `rhost`, kedalaman crawl regional CIS/EU lebih baik, dan pemblokiran dork tidak seagresif Google.

| Operator | Sintaks | Deskripsi |
|----------|--------|-------------|
| Bentuk exact | `!word` | Tanpa sinonim, tanpa infleksi — hanya bentuk kata exact |
| Frasa | `"exact phrase"` | Semua kata dalam urutan dan bentuk exact |
| Wildcard dalam frasa | `"phrase * word"` | `*` = satu kata yang hilang di dalam tanda kutip |
| Kata wajib | `+word` | Kata harus muncul — tidak opsional |
| Logika OR | `word1 \| word2` | Salah satu term cocok |
| Pengelompokan | `term (a \| b)` | Mengontrol scope OR |
| Negasi | `-word` | Kecualikan dokumen yang mengandung kata ini |
| URL match | `url:domain.com/path*` | Cocokkan path URL; `*` adalah wildcard |
| Site | `site:domain.com` | Semua halaman di bawah domain termasuk subdomain |
| Host | `host:www.domain.com` | Hanya hostname exact |
| **Reverse host** | `rhost:com.domain.*` | **Khusus Yandex** — enum subdomain wildcard (urutan TLD terbalik) |
| Level domain | `domain:ru` atau `domain:example` | Cocokkan berdasarkan TLD atau nama domain second-level |
| Tipe file | `mime:pdf` | Didukung: pdf, doc, docx, xls, xlsx, ppt, pptx, rtf, html, swf, odt, ods, odg, odp |
| Bahasa | `lang:en` | Filter berdasarkan bahasa halaman: ru, uk, be, en, fr, de, kk, tt, tr |
| Tanggal exact | `date:20240101` | Halaman diindeks pada tanggal ini (YYYYMMDD) |
| Rentang tanggal | `date:20240101..20241231` | Halaman diindeks dalam rentang |
| Perbandingan tanggal | `date:>20240101` | Lebih baru dari tanggal |

---

## Template Dork Yandex (Bug Bounty)

### 1. Enumerasi Subdomain
```
rhost:com.TARGET.*
rhost:com.TARGET.a*
rhost:com.TARGET.b*
rhost:com.TARGET.api*
rhost:com.TARGET.admin*
rhost:com.TARGET.dev*
rhost:com.TARGET.staging*
rhost:com.TARGET.internal*
```
> Kerjakan melalui huruf alfabet + pola prefix yang diketahui. Wildcard `rhost` Yandex menemukan subdomain yang terlewat oleh Google.

### 2. File Sensitif yang Terpapar
```
site:TARGET.com mime:pdf
site:TARGET.com mime:xls
site:TARGET.com mime:xlsx
site:TARGET.com mime:doc
site:TARGET.com mime:docx
site:TARGET.com url:*.sql
site:TARGET.com url:*.bak
site:TARGET.com url:*.backup
site:TARGET.com url:*.dump
site:TARGET.com url:*.log
site:TARGET.com url:*.env
site:TARGET.com url:*.config
site:TARGET.com url:*.conf
site:TARGET.com url:*.yaml
site:TARGET.com url:*.json -url:*/api/*
```

### 3. Listing Direktori
```
site:TARGET.com "Index of /"
site:TARGET.com "Parent Directory" "Index of"
site:TARGET.com "Index of /.ssh/"
site:TARGET.com "Index of /backup"
site:TARGET.com "Index of /uploads"
site:TARGET.com "Index of /logs"
site:TARGET.com "Index of /config"
```

### 4. Panel Admin & Internal
```
site:TARGET.com url:*/admin*
site:TARGET.com url:*/admin/* -url:*/blog/* -url:*/article/*
site:TARGET.com url:*/administrator*
site:TARGET.com url:*/manage*
site:TARGET.com url:*/dashboard*
site:TARGET.com url:*/internal*
site:TARGET.com url:*/backoffice*
site:TARGET.com url:*/staff*
site:TARGET.com url:*/superuser*
site:TARGET.com url:*/ops*
```

### 5. Permukaan Login & Auth
```
site:TARGET.com url:*/login*
site:TARGET.com url:*/signin*
site:TARGET.com url:*/auth*
site:TARGET.com url:*/oauth*
site:TARGET.com url:*/sso*
site:TARGET.com url:*/saml*
site:TARGET.com url:*/reset*
site:TARGET.com url:*/forgot*
```

### 6. Endpoint API & Dev
```
site:TARGET.com url:*/api/*
site:TARGET.com url:*/v1/*
site:TARGET.com url:*/v2/*
site:TARGET.com url:*/graphql*
site:TARGET.com url:*/swagger*
site:TARGET.com url:*/openapi*
site:TARGET.com url:*/api-docs*
site:TARGET.com url:*/debug*
site:TARGET.com url:*/healthcheck*
site:TARGET.com url:*/.well-known/*
```

### 7. Halaman Error & Stack Trace
```
site:TARGET.com "Fatal error"
site:TARGET.com "stack trace"
site:TARGET.com "Traceback (most recent call last)"
site:TARGET.com "Warning: mysql_"
site:TARGET.com "ORA-" "Oracle"
site:TARGET.com "SQL syntax"
site:TARGET.com "Uncaught exception"
site:TARGET.com "500 Internal Server Error"
site:TARGET.com "Microsoft OLE DB"
```

### 8. Kredensial & Kunci Bocor
```
site:TARGET.com "api_key"
site:TARGET.com "apikey"
site:TARGET.com "access_token"
site:TARGET.com "client_secret"
site:TARGET.com "BEGIN RSA PRIVATE KEY"
site:TARGET.com "BEGIN OPENSSH PRIVATE KEY"
site:TARGET.com "-----BEGIN CERTIFICATE-----"
site:TARGET.com "password" mime:xls
site:TARGET.com "credentials" mime:pdf
```

### 9. Cloud Storage & Paparan File
```
site:s3.amazonaws.com "TARGET"
site:storage.googleapis.com "TARGET"
site:blob.core.windows.net "TARGET"
"TARGET.com" site:pastebin.com
"TARGET.com" site:github.com "password"
"TARGET.com" site:github.com "secret"
"TARGET.com" site:github.com "api_key"
```

### 10. Dork Spesifik Teknologi
```
# PHP
site:TARGET.com url:*.php?id=
site:TARGET.com "phpinfo()"

# WordPress
site:TARGET.com url:*/wp-admin*
site:TARGET.com url:*/wp-content/uploads*

# Jenkins / CI
site:TARGET.com url:*/jenkins*
site:TARGET.com "Dashboard [Jenkins]"

# Jira / Confluence
site:TARGET.com url:*/jira*
site:TARGET.com url:*/confluence*

# Kibana / Elasticsearch
site:TARGET.com url:*/kibana*
site:TARGET.com url:*:9200/_cat*

# Git exposure
site:TARGET.com url:*/.git*
site:TARGET.com "git" url:*/.git/config
```

---

## Template Dork Google (Engine Sekunder)

Gunakan ketika cakupan Yandex tipis atau untuk GitHub/Pastebin yang diindeks buruk oleh Yandex.

```
# Google equivalents
site:TARGET.com filetype:pdf
site:TARGET.com filetype:xls password
[REDACTED] inurl:admin
site:TARGET.com inurl:login
site:TARGET.com intitle:"index of"
site:TARGET.com ext:env OR ext:config OR ext:yaml
site:TARGET.com intext:"api_key" OR intext:"apikey"

# GitHub
site:github.com "TARGET.com" password
[REDACTED] "TARGET.com" secret
site:github.com "TARGET.com" token

# Google Cache / Wayback crossover
cache:TARGET.com/admin
```

---

## Template Dork Bing (Engine Tersier)

Bing kadang mengindeks halaman yang telah di-deindex oleh Yandex/Google.

```
site:TARGET.com filetype:pdf
site:TARGET.com inurl:admin
site:TARGET.com inurl:.env
site:TARGET.com "Index of /"
```

---

## Alur Kerja

1. **Deklarasikan scope** — konfirmasi `TARGET.com` dalam scope sebelum query apa pun
2. **Mulai dengan sweep subdomain `rhost`** — scan alfabet, prefix umum (api, admin, dev, staging, internal, auth)
3. **Jalankan dork paparan file** — pdf, xls, sql, bak, env, config
4. **Periksa permukaan admin/auth** — panel baru yang ditemukan = tambahkan ke antrean uji
5. **Jalankan dork error + kredensial** — kemenangan cepat P3/P4
6. **Periksa GitHub/Pastebin** — kebocoran kredensial `"TARGET.com"`
7. **Catat semua URL berguna** — simpan ke `notes/dork-[target]-[date].md`
8. **Nilai dan eskalasi** — terapkan signal scoring ke hit apa pun

---

## Format Output

Untuk setiap hit dork yang berguna, tulis satu baris di catatan sesi:
```
DORK: [engine] [query] → [what found] → [URL] → [confidence%] → [next action]
```
Contoh:
```
DORK: yandex rhost:com.target.* → found staging.target.com, dev.target.com → [urls] → 70% → add to attack surface
DORK: yandex site:target.com url:*.env → env file at /public/.env → [url] → 95% → read file + escalate
```

---

## Simpan Hasil

- Subdomain baru → `notes/subdomains-[target].md`
- File terpapar → segera uji + eskalasi per signal scoring
- Panel admin → tambahkan ke `cache/endpoints/[target]-clusters.md` di bawah klaster Admin
- Kredensial / kunci → `findings/` segera, notifikasi lokal (notify.mjs)
