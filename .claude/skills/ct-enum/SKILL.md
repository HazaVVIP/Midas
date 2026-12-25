---
name: ct-enum
description: GUNAKAN SKILL INI saat mengenumerasi subdomain via Certificate Transparency. Rantai fallback multi-sumber (chaos.projectdiscovery.io → rapiddns → crt.sh → anubisdb → hackertarget) dengan batasan harness terdokumentasi. Menggantikan penambangan CT ad-hoc; gunakan SEBELUM recon aktif dan SEBELUM menjalankan `dork` atau `subdomain-takeover`.
---

# Enumerasi CT — Penemuan Subdomain Multi-Sumber

## Kapan Dimuat
- Awal recon pada target baru mana pun
- Memperluas attack surface untuk target yang sudah ada (`dork-supplement-*.md`)
- Pra-terbang untuk pemeriksaan subdomain takeover manual
- Setelah `import-program` menyusun target baru

## Kenapa CT-dulu
Certificate Transparency mencatat setiap sertifikat TLS yang pernah diterbitkan untuk sebuah domain. Setiap subdomain staging/dev/admin/internal yang memiliki HTTPS ada di CT. Ini **jauh lebih lengkap daripada scraping search-engine** dan bekerja tanpa kekhawatiran kuota.

---

## Rantai Sumber (gunakan berurutan; berhenti pada keberhasilan pertama)

### 1. chaos.projectdiscovery.io (PRIMER — terautentikasi API-key, dikurasi bug-bounty)
```bash
curl -s -H "Authorization: $CHAOS_API_KEY" "https://dns.projectdiscovery.io/dns/TARGET.com/subdomains" | jq -r '.subdomains[]' | sed "s/$/.TARGET.com/"
```
- Kunci ada di `.claude/local/env.sh` sebagai `$CHAOS_API_KEY` — `source .claude/local/env.sh` dulu
- ProjectDiscovery mengurasi dataset ini khusus dari scope program bug bounty aktif — luar biasa cocok dengan target aktual house ini, dan terautentikasi sehingga tidak ada batas sampling guest-mode seperti rapiddns
- Tidak setiap domain ada di dataset Chaos (ini dikurasi program bounty, bukan universal) — hasil kosong/404 adalah "tidak tercakup" yang nyata, jatuh ke sumber 2 alih-alih mencoba ulang
- Satu panggilan HTTP terautentikasi, tanpa ketidakpastian rate-limit seperti sumber gratis di bawah

### 2. rapiddns.io (SEKUNDER — sumber gratis paling andal)
```
https://rapiddns.io/subdomain/TARGET.com?full=1
```
- Tabel HTML pre-rendered; WebFetch mem-parse dengan baik via summarization
- Dibatasi ~80 host dalam mode guest (sampel dari set yang lebih besar)
- Bekerja untuk domain top-level + ccTLD: `target.com`, `target.co.uk`, `target.com.br`, dll.

### 3. crt.sh JSON (TERSIER — ketika rapiddns tipis)
```
https://crt.sh/?q=TARGET.com&output=json
```
- Mengembalikan array JSON; minta WebFetch untuk field `name_value`
- **Intermiten (502 / timeout)** — ulangi sekali, lalu pindah ke sumber berikutnya
- Terbaik untuk enumerasi penuh ketika sampel rapiddns terlalu kecil
- Filter hostname yang cocok dengan kata kunci layanan untuk menghindari noise infra massal

### 4. anubisdb.com (KEEMPAT)
```
https://anubisdb.com/anubis/subdomains/TARGET.com
```
- Sering kosong untuk domain lebih kecil
- Fallback cepat; satu panggilan HTTP
- Catatan: `jldc.me` dan `jonlu.ca` mengalihkan ke sini (WebFetch akan melaporkan rantai redirect)

### 5. hackertarget.com hostsearch (KELIMA)
```
https://api.hackertarget.com/hostsearch/?q=TARGET.com
```
- Output CSV: `hostname,ip` per baris
- Batas query harian di tier gratis; gunakan hemat
- Berguna untuk mendapatkan hostname saja dengan cepat

---

## Alur Kerja

### Langkah 1 — Jalankan sumber berurutan
```
curl chaos.projectdiscovery.io (authenticated) → if rich (>10 hosts), DONE
WebFetch rapiddns.io → if rich (>10 hosts), DONE
WebFetch crt.sh JSON → for missing depth or to confirm
WebFetch anubisdb.com → if both above thin
WebFetch hackertarget → final fallback
```

### Langkah 2 — Coba domain alternatif
Untuk domain brand di mana program mencakup akuisisi/brand saudara:
- Brand pemilik: `*.target.com`
- Varian ccTLD: `.de`, `.fr`, `.com.br`, `.co.uk`, `.com.au`
- Domain brand yang diakuisisi (cari di CLAUDE.md / skill acquisitions)

### Langkah 3 — Klasifikasikan host per-tier
Kelompokkan berdasarkan relevansi attack-surface:

**Tier 1 — auth/admin/internal:**
- Host yang mengandung: `admin`, `login`, `auth`, `sso`, `idp`, `id`, `account`, `portal`, `dashboard`, `manage`, `console`, `internal`, `private`, `staff`, `backoffice`
- Prioritas probe GET langsung

**Tier 2 — API / microservice:**
- Host yang mengandung: `api`, `gateway`, `gw`, `rest`, `graphql`, `rpc`, `service`, `svc`, `webhook`, `hook`, `mobile`, `m.`, `mapi`, `mobileapi`
- Wilayah IDOR lintas-tenant

**Tier 3 — staging / dev / test (SINYAL TINGGI):**
- Host yang mengandung: `staging`, `stage`, `stg`, `dev`, `development`, `test`, `tst`, `qa`, `uat`, `preprod`, `pp`, `prp`, `recette`, `rct`, `sandbox`, `sbx`, `demo`, `beta`, `preview`, `prev`, `legacy`, `old`
- Replay auth lintas-env; ambang auth lebih lemah; sering berbagi DB pengguna prod

**Tier 4 — DMZ/infra/pendukung:**
- Host yang mengandung: `cdn`, `static`, `media`, `assets`, `mta`, `mail`, `smtp`, `imap`, `ns1`, `ns2`, `mx1`, `mx2`, `ldap`, `ad`, `dmz`, `proxy`, `vpn`
- Prioritas lebih rendah

**Tier 5 — konten:**
- Host: `www`, `blog`, `help`, `support`, `docs`, `status`, `careers`, `jobs`, `press`, `investors`
- Biasanya bernilai rendah; skim saja

### Langkah 4 — Identifikasi kata kunci SINYAL TINGGI
Tandai hostname apa pun yang mengandung:
- `phpmyadmin`, `pma`, `myadmin`
- `jenkins`, `jira`, `confluence`, `gitlab`, `gitea`, `bitbucket`
- `sentry`, `kibana`, `grafana`, `prometheus`, `consul`, `vault`
- `webvpn`, `sslvpn`, `pulse`, `fortinet`
- `adfs`, `idp`, `saml`, `sso-legacy`
- `puppet`, `salt`, `chef`, `ansible`
- `internal`, `corp`, `intranet`
- `oracle`, `sap`, `successfactors`, `dynamics`, `workday`
- `webdisk`, `cpanel`, `whm`, `plesk`, `webmin`
- `register`, `enrollment`

### Langkah 5 — Tulis output
Tambahkan ke `targets/[slug]/notes/dork-supplement-YYYY-MM-DD.md` (atau `dork-YYYY-MM-DD.md` untuk pass dork pertama):

```
# Dork Supplement — [target] — [date] (CT enum)

Source: [rapiddns.io | crt.sh | anubisdb | hackertarget] — N hosts.

## Subdomains tier-classified

**Tier 1 — auth/admin (HIGH SIGNAL):** [list]
**Tier 2 — APIs:** [list]
**Tier 3 — staging/dev/test:** [list]
**Tier 4 — DMZ/infra:** [list]
**Tier 5 — content:** [list]

## Hunt threads
1. [HIGH SIGNAL host]: [why interesting]
2. ...

## Acquisitions / Group context
[parent / sister brands / cross-pollination notes]
```

---

## Integrasi akuisisi/anak perusahaan
Setelah CT enum, muat skill `acquisitions-enrichment` untuk memperluas ke domain induk/saudara/anak.

---

## Penanganan kegagalan

| Sumber | Mode kegagalan | Aksi |
|---|---|---|
| rapiddns.io | 502, "no results" | ulangi sekali, lalu crt.sh |
| crt.sh | 502, timeout (dataset besar seperti icloud.com) | filter prompt ke kata kunci spesifik, atau ulangi dengan scope lebih kecil |
| anubisdb | kosong `[]` | lanjut ke hackertarget |
| hackertarget | rate-limit | dokumentasikan; tunda ke sesi berikutnya |
| SEMUA gagal | jejak CT tipis | catat di file dork: "surface lives behind login → JS recon next session" |

Jika jejaknya benar-benar tipis (<5 host di semua sumber), surface target hidup **di balik autentikasi**. Lewati CT dan muat skill `frontend-analysis` sebagai gantinya — registrasi attacker + petakan endpoint post-auth dari JS bundle.

---

## Skill terkait
- `dork` — query search-engine untuk file/panel/kredensial (setelah CT enum)
- Subdomain takeover manual — gunakan output CT enum untuk memeriksa CNAME dangling
- `acquisitions-enrichment` — perluas ke brand induk/saudara
- `frontend-analysis` — ketika jejak CT tipis
- `historical-recon` — path URL Wayback (membutuhkan tool Go)
