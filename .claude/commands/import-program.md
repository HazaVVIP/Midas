---
description: Parse detail program bug bounty yang ditempel dan scaffold workspace target lengkap yang sudah terisi sebelumnya
argument-hint: "<paste full program text from Bugcrowd / Yeswehack / Intigriti / Zerocopter — OR a program URL>"
---

Anda telah menerima detail program mentah yang ditempel dari platform bug bounty. Parse teks di $ARGUMENTS dan scaffold workspace target lengkap dengan CLAUDE.md yang sudah terisi sebelumnya.

## Langkah −1 — Fallback input hanya-URL

Jika `$ARGUMENTS` adalah satu URL (tanpa teks scope yang ditempel):

### Langkah -1a — Fast-path API YesWeHack (periksa dulu)

Jika URL cocok `yeswehack.com/programs/<slug>` ATAU argumennya `ywh:<slug>`:
1. Ekstrak slug dari URL atau prefix `ywh:`.
2. Ambil dari API publik YWH: `GET https://api.yeswehack.com/programs/<slug>` → `_tmp/ywh-detail-<slug>.json`
3. Parse menggunakan pemetaan field di mode import perintah `/ywh` (`.title` → program_name, `.scope[]` → in_scope_*, `.reward_chart` → rewards, dll.)
4. Jika API mengembalikan 200 dengan data: **lanjut langsung ke Langkah 0 dengan field yang diekstrak.** Lewati Langkah -1b dan -1 (tidak perlu WebFetch halaman program).
5. Jika API mengembalikan 404 / error: jatuh ke Langkah -1b.

### Langkah -1b — Fallback URL generik

Untuk URL non-YWH, atau jika Langkah -1a gagal:
1. Coba `WebFetch <URL>` untuk mengekstrak scope. Banyak halaman program merender scope-nya di HTML bahkan tanpa autentikasi.
2. Jika fetch mengembalikan login wall / halaman consent (program privat Bugcrowd, login wall YWH): **JANGAN scaffold CLAUDE.md kosong.** Sebaliknya:
- Catat input-required (`notify.mjs -Type input`) yang meminta brief yang ditempel: `node .claude/tools/local/notify.mjs -Type input -Reason "Program scope behind login wall — paste the full brief and re-run /import-program"`
- Berhenti di sini.
3. **JANGAN PERNAH membiarkan bagian In-Scope Assets kosong.** Scope kosong = target yang nanti dilewati recon (ini terjadi pada apple/CLAUDE.md). Jika Anda tidak dapat menentukan scope, batalkan import.

## Langkah 0 — Pemicu pengayaan akuisisi

Setelah parsing scope, jika perusahaan adalah holding yang dikenal atau memiliki konteks akuisisi/induk yang terlihat, **muat skill `acquisitions-enrichment`** dan jalankan sebelum menulis CLAUDE.md. Outputnya masuk ke bagian `## Subsidiaries / Group context` di file target. Cheat sheet holding-company Mudhaxk ada di `acquisitions-enrichment` — gunakan itu.

---

## Langkah 0 — Triase Klasifikasi Hadiah (jalankan SEBELUM Langkah 1)

**Putuskan apakah akan import sama sekali.** Misklasifikasi memiliki biaya nyata:
- Mengimpor program tanpa bayaran membuang workspace dan sesi recon.
- MEMBUANG program yang membayar adalah bounty yang terlewat (ini terjadi pada Nedap Healthcare 2026-05 — "you will be eligible for a reward" salah diklasifikasikan sebagai diskresioner dan dilewati).

Klasifikasikan bahasa hadiah ke SATU dari empat tier. Gunakan **kutipan verbatim persis**, bukan parafrase:

| Tier | Sinyal | Tindakan default |
|------|---------|----------------|
| **A — Membayar eksplisit** | Tabel hadiah terbit dengan jumlah uang (mis. "P1: $500–$2000", "Critical: €2000"); "we pay up to X"; mata uang + rentang eksplisit | **IMPORT** |
| **B — Eligible tegas** | "You **will** be eligible for a reward", "we **offer** a reward", "we recognise [...] with a reward", bahasa membayar terkonfirmasi tanpa tier terbit | **IMPORT** (gunakan estimasi benchmark Zerocopter sebagai tier placeholder) |
| **C — Diskresioner "may"** | "We **may** offer a reward", "at our discretion", "depending on impact we **could** reward" | **IMPORT hanya jika pengguna mengonfirmasi** ATAU target adalah vertikal bernilai tinggi (healthcare/finance/gov) — tandai mencolok di Special Notes |
| **D — Non-moneter / volunteer** | Hanya "Wall of Fame" / "Hall of Fame", "we thank you publicly", non-profit / dijalankan volunteer tanpa bahasa hadiah sama sekali | **BUANG** secara default; munculkan ke pengguna dengan catatan "no monetary reward — confirm before import" |

**Proses untuk kasus ambigu**:
1. Jika beberapa fragmen bahasa bertentangan, ambil **sinyal membayar terkuat** sebagai klasifikasi (mis. jika program mengatakan baik "we may offer a reward" dan mencantumkan "P1: €1000+" → Tier A).
2. **Untuk program Zerocopter dan self-hosted**: mirror security.txt / firebounty pihak ketiga sering melewatkan bahasa hadiah. Selalu fetch ulang halaman kanonis Zerocopter `app.zerocopter.com/.../cvd/<uuid>` secara langsung sebelum mengklasifikasikan sebagai Tier D.
3. Keluarkan klasifikasi + 1 baris kutipan verbatim di atas bagian `## Reward Tiers` CLAUDE.md yang akhirnya.

Contoh:
```
## Reward Tiers
**Classification: Tier B (firm eligible)** — verbatim: "Depending on the severity and in case your reported vulnerability is solved or led to a change in our services, you will be eligible for a reward."
```

---

## Langkah 1 — Parse teks program

Baca setiap field di bawah dari teks yang ditempel. Gunakan "unknown" hanya jika benar-benar tidak ada.

| Field | Apa yang diekstrak |
|-------|----------------|
| `program_name` | Nama resmi program lengkap |
| `slug` | Nama folder huruf kecil pendek — strip suffix legal (mis. "PT. Nusa Satu Inti Artha (DOKU)" → `doku`, "Sezzle's bug bounty" → `sezzle`) |
| `platform` | Bugcrowd / Intigriti / Yeswehack / Zerocopter / Self-hosted |
| `program_url` | URL halaman program jika ada |
| `date_started` | Tanggal hari ini dalam YYYY-MM-DD |
| `description` | Ringkasan 1–2 kalimat tentang apa yang dilakukan perusahaan/produk |
| `in_scope_web` | URL web yang ditandai in-scope, dengan label nilai/prioritas aset |
| `in_scope_api` | Endpoint API yang ditandai in-scope, dengan label nilai/prioritas aset |
| `in_scope_mobile_android` | Target aplikasi Android |
| `in_scope_mobile_ios` | Target aplikasi iOS |
| `in_scope_other` | Aset in-scope lainnya |
| `out_of_scope` | Semua domain, tipe vuln, atau aset yang dikecualikan secara eksplisit |
| `rewards` | Tabel severity-ke-bounty — lihat Aturan Tier Hadiah di bawah untuk format persis per platform |
| `restrictions` | Aturan pengujian keras (no DoS, no scanner, no prod, rate-limit traffic, dll.) |
| `user_agent` | String append User-Agent yang diperlukan jika ditentukan |
| `test_credentials` | Metode self-reg, persyaratan alias email, kartu uji, OTP, login bank, PIN |
| `special_notes` | Pengumuman, item WONTFIX yang diketahui, duplikat yang sudah diterima, ID kolaborasi |
| `qualifying_vulns` | Tipe vuln yang diterima secara eksplisit |
| `non_qualifying_vulns` | Tipe vuln yang ditolak secara eksplisit |
| `auth_notes` | Metode pembuatan akun, persyaratan verifikasi, platform alias email |
| `avg_reward` | Hadiah rata-rata atau maks jika ditampilkan |
| `response_sla` | SLA respons pertama jika ditampilkan |

---

## Aturan Tier Hadiah (wajib — baca sebelum menulis tabel hadiah apa pun)

### Program Bugcrowd

Bugcrowd menggunakan label prioritas **P1/P2/P3/P4**. Setiap prioritas memiliki **rentang** dolar (mis. `$1,000 – $1,250`) — payout persis dihitung oleh formula berbasis CVSS Bugcrowd dalam rentang itu.

- Salin rentang dari halaman program persis seperti yang diterbitkan (mis. `P1 | $2,500 – $3,000`)
- Jika program memiliki beberapa grup target (Website vs. Cloud vs. Demo vs. Agents), buat **tabel terpisah per grup** — mis. `## Reward Tiers — Website`, `## Reward Tiers — Cloud Platform`
- Beberapa program self-managed hanya mendefinisikan P1/P2 (tanpa P3/P4) untuk grup tertentu — hanya sertakan tier yang benar-benar diterbitkan program; JANGAN tambahkan baris TBD untuk tier yang hilang
- Jika program mendefinisikan bonus P1 khusus (mis. bonus $4,000 Codat), tambahkan sebagai baris sendiri di atas P1

Contoh (program tabel tunggal standar):
```
## Reward Tiers
| Priority | Range |
|----------|-------|
| P1 | $2,500 – $3,000 |
| P2 | $1,000 – $1,250 |
| P3 | $250 – $500 |
| P4 | $50 – $100 |
```

### Program YesWeHack

YesWeHack menggunakan label severity **Critical / High / Medium / Low**. Payout **berbasis rentang**, bukan nilai tetap. Nilai yang diterbitkan adalah titik referensi pada skala geser:

**Formula rentang (terapkan ke setiap baris kecuali Critical):**
- Critical: nilai maks tetap (mis. `€2,000`)
- High: `[High value] – [Critical value]`
- Medium: `[Medium value] – [High value]`
- Low: `[Low value] – [Medium value]`

Contoh — jika program menerbitkan Low=€100, Medium=€300, High=€900, Critical=€2,000:
```
## Reward Tiers
| Severity | Range |
|----------|-------|
| Critical | €2,000 |
| High | €900 – €2,000 |
| Medium | €300 – €900 |
| Low | €100 – €300 |
```

**Program dengan beberapa tier aset** (mis. kolom Critical Tier / High Tier / Medium Tier): buat satu kolom per tier aset. Terapkan formula rentang yang sama **di dalam setiap kolom secara independen**. Baris Critical tetap tetap per kolom:

```
## Reward Tiers
| Severity | Critical Tier | Medium Tier | Low Tier |
|----------|--------------|-------------|----------|
| Critical | €3,000 | €1,500 | €600 |
| High | €1,500 – €3,000 | €800 – €1,500 | €300 – €600 |
| Medium | €500 – €1,500 | €300 – €800 | €100 – €300 |
| Low | €100 – €500 | €50 – €300 | €50 – €100 |
```

**Program dengan matriks Asset Value × Severity** (mis. gaya DOKU: baris aset High/Medium × kolom CVSS Low/Medium/High/Critical): terapkan formula rentang di sepanjang baris (kolom Low = Low–Medium, kolom Medium = Medium–High, kolom High = High–Critical, kolom Critical = tetap):

```
## Reward Tiers
| Asset Value | Low (CVSS) | Medium (CVSS) | High (CVSS) | Critical (CVSS) |
|-------------|-----------|--------------|------------|----------------|
| High        | $50 – $300 | $300 – $800  | $800 – $2,000 | $2,000       |
| Medium      | $50 – $150 | $150 – $500  | $500 – $1,500 | $1,500       |
```

---

## Langkah 2 — Buat struktur direktori

Buat setiap direktori dan file yang tercantum di bawah. Gunakan Write untuk membuat file placeholder.

Direktori yang dibuat (gunakan Write dengan placeholder `.gitkeep` jika perlu):
```
targets/<slug>/notes/
targets/<slug>/gadgets/
targets/<slug>/leads/
targets/<slug>/primitives/
targets/<slug>/findings/
targets/<slug>/reports/
targets/<slug>/sessions/
targets/<slug>/cache/requests/
targets/<slug>/cache/responses/
targets/<slug>/cache/js/
targets/<slug>/cache/endpoints/
targets/<slug>/cache/techniques/
```

File yang dibuat (kosong, digunakan oleh pipeline klasifikasi):
- `targets/<slug>/cache/.dedup` — kosong
- `targets/<slug>/cache/classification-log.tsv` — kosong
- `targets/<slug>/cache/cost-log.tsv` — kosong
- `targets/<slug>/notes/failure-patterns.md` — dengan header `# Failure Patterns — <program_name>`
- `targets/<slug>/notes/scoring-weights.md` — lihat **Langkah 2.5** di bawah untuk template sadar-industri, BUKAN hanya header kosong.

---

## Langkah 2.5 — Deteksi Industri + Template Bobot Skoring

Deteksi industri dari field `description` yang diparse. Kehadiran industri adalah **pengali severity** karena regulator (HIPAA / GDPR / NEN 7510 / PCI / PSD2 / dll.) memperlakukan paparan data sebagai dampak lebih tinggi daripada bug yang sama di vertikal non-regulasi. Triager dan pemilik program menetapkan harga sesuai itu.

| Sinyal industri di description | Tag | Pengali |
|--------------------------------|-----|------------|
| "healthcare", "patient", "EHR", "EPD", "ECD", "zorg", "medical", "hospital", "care provider" | `healthcare` | **+1 tier severity** pada paparan PHI / IDOR / cross-org auth bypass apa pun |
| "bank", "financial", "payment", "payroll", "salaris", "PSD2", "open banking" | `finance` | **+1 tier severity** pada paparan PII/data finansial atau bug state transaksi apa pun |
| "government", "gemeente", "municipality", "public sector", "citizen" | `gov` | **+1 tier severity** pada paparan PII apa pun |
| "children", "kids", "kindplanner", "childcare", "school", "minor" | `minors` | **+1 tier severity** pada bug paparan PII atau konten apa pun (data kategori khusus di bawah GDPR Art. 8) |
| "ID verification", "KYC", "passport", "driver's license", "selfie" | `identity` | **+1 tier severity** pada bug paparan dokumen apa pun |
| (tidak ada di atas) | `general` | tanpa pengali |

Tulis `targets/<slug>/notes/scoring-weights.md` dengan template ini (substitusi `<industry>` dengan tag yang terdeteksi, atau `general`):

```markdown
# Scoring Weights — <program_name>

## Industry Tag
`<industry>` — detected from description: "<verbatim phrase that matched>"

## Severity Multipliers
- **Data exposure (PHI / PII / financial / KYC docs)**: +1 severity tier when industry tag ≠ `general`
- **Cross-tenant / cross-org auth bypass**: +1 tier when multi-tenant SaaS for regulated verticals
- **Authn/Authz on critical objects**: standard scoring
- **Discretionary reward programs**: do NOT apply tier multipliers — discretionary reward already prices in uncertainty; multipliers stack with paid programs only.

## Bug Class Weights (per-target customisation)
- Auth lifecycle: standard (1.0×) — adjust if program emphasises auth-rejection in qualifying-vulns
- IDOR: standard (1.0×) — **+0.2× for `<industry>` if industry tag is healthcare/finance/gov/minors/identity**
- State corruption: standard (1.0×)
- Privilege escalation: standard (1.0×)
- SSRF / Command injection: standard (1.0×)
- XSS / CSRF: 0.7× by default (most targets de-prioritise)

## Override Notes
<!-- Update during engagement when triager feedback contradicts these defaults -->
```

Jika tag industri adalah `general`, tulis template lebih tipis (tanpa bagian pengali, hanya bobot kelas bug yang diset 1.0×).

---

## Langkah 3 — Tulis targets/<slug>/CLAUDE.md

Isi setiap bagian dari data yang diparse. JANGAN tinggalkan placeholder template — gunakan nilai hasil parse yang sebenarnya. Hapus bagian yang tidak memiliki data.

```markdown
# Target: <program_name>
Platform: <platform>
Program URL: <program_url>
Date Started: <date_started>
Slug: <slug>

## Program Overview
<description>

**Avg Reward:** <avg_reward>  
**First Response SLA:** <response_sla>

## Folder Structure
targets/<slug>/
├── notes/             ← raw observations (confidence < 60%)
├── gadgets/           ← reusable building blocks for chains (no realism gate)
├── leads/             ← ≥60% signals
├── primitives/        ← ≥85% confirmed gadgets
├── findings/          ← 100% PoC validated
├── reports/           ← submission-ready
├── sessions/          ← per-session folders
└── cache/
├── requests/
├── responses/
├── js/
├── endpoints/
├── techniques/    ← tested techniques per endpoint slug
├── .dedup
├── classification-log.tsv
└── cost-log.tsv

## Reward Tiers
<reward table — use actual numbers>

## In-Scope Assets

### Web
<list each URL with its asset value/priority label>

### API
<list each API endpoint with its asset value/priority label>

### Mobile — Android
<list>

### Mobile — iOS
<list>

## Out of Scope
<bullet list of all explicit exclusions>

## Testing Restrictions
<bullet list of hard rules — one per line>

## Required User-Agent
<user_agent value, or "None specified">

## Test Credentials
<all test account info — self-reg method, email alias, card number, OTP, bank credentials, PIN — formatted clearly>

## Qualifying Vulnerabilities
<bullet list from program>

## Non-Qualifying Vulnerabilities
<bullet list from program>

## Special Notes / Announcements
<known duplicates, WONTFIX items, collaboration IDs, program announcements — one per bullet>

## Auth Model
<!-- Fill after initial recon -->
- Token type: JWT / Session cookie / OAuth / API Key
- Token location: Authorization header / Cookie / LocalStorage
- Auth endpoints: login, register, reset, 2FA
- Account creation: <auth_notes — self-reg, verification needed, email alias required>

## My Focus Areas (aligned to specialisation)
<!-- Pre-scored attack surfaces based on scope -->
- Auth lifecycle: <list auth/OTP/email-change endpoints visible in scope>
- IDOR surfaces: <list account/profile/org/financial endpoints>
- State corruption: <list multi-step flows>
- Privilege escalation: <list role/invite/admin surfaces>

## Known Gadgets
<!-- Confirmed primitives — updated during engagement -->

## Submitted Findings
| Date | Title | Severity | Status | Payout |
|------|-------|----------|--------|--------|

## Return Visit Notes
<!-- Partial signals, new features, endpoints not yet tested -->
```

---

## Langkah 4 — Tulis targets/<slug>/SESSION.md

```markdown
# Session Log — <program_name>

| Date | Session ID | Hypothesis | Outcome | Confidence |
|------|------------|------------|---------|------------|

## Active Hypotheses
<!-- One per row: Target | Endpoint | Bug Class | Hypothesis | Score -->

## Dead Surfaces
<!-- Endpoints killed — reason in notes/failure-patterns.md -->
```

---

## Langkah 5 — Laporkan ke pengguna

Cetak tabel ringkasan:
- Slug yang digunakan
- Platform yang terdeteksi
- Jumlah target web in-scope
- Jumlah target API in-scope
- Jumlah target mobile in-scope
- File yang dibuat (daftar)
- Field apa pun yang hilang / diset "unknown"
- Dua permukaan serangan paling menarik berdasarkan spesialisasi Anda (auth lifecycle + IDOR) dan item scope mana yang memetakan ke sana
