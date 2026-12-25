---
description: Riset program publik GoBugFree — cocok dengan skill, difilter hanya software/web/API. Kode skill: auth · idor · financial-idor · priv-esc · state · oauth · saml · race · pii · wide · api · cspt — atau gunakan "all" untuk sweep spesialisasi penuh.
argument-hint: "match <skill-code(s) | all | best> | search <keyword> | import <slug> | (no args = skill code reference)"
---

# Peneliti Program GoBugFree

GoBugFree (sebelumnya BugBountyHub) adalah platform bug bounty asal Swiss. Direktori program di `gobugfree.com/programs/` sebagian bersifat publik — ~60% program terlihat sepenuhnya tanpa login, ~40% menampilkan "Login required" dan membutuhkan autentikasi untuk detail scope. Registrasi diperlukan untuk program yang digerbangi dan untuk mengirim laporan.

⚠ **Catatan platform:**
- **Platform kecil.** GoBugFree masih tahap awal dengan lebih sedikit program publik dibanding platform besar. Perkirakan 5-20 program publik aktif.
- **Fokus Swiss/EU.** Program terutama dari perusahaan Swiss dan Eropa. Kepatuhan GDPR native.
- **Hadiah dalam CHF.** 1 CHF ≈ 1.10 USD. Rentang payout moderat (CHF 100–3,000 tipikal).
- **Verifikasi identitas wajib.** GoBugFree menggunakan fidentity untuk pemeriksaan ID yang patuh FINMA. Harus verifikasi sebelum hunting.
- **Safe harbor hukum.** Program beroperasi di bawah hukum pidana Swiss (Art. 143 & 143bis StGB) — perlindungan hukum kuat bagi peneliti.

---

## Penyiapan Akun Pertama Kali (Foxhound — sekali saja)

~40% program digerbangi login. Buat akun sekali, tangkap cookie, lalu gunakan ulang selamanya untuk mengakses katalog program penuh.

### Step 1 — Navigasi ke registrasi
```
mcp__foxhound__navigate → https://gobugfree.com/register
```

### Step 2 — Isi formulir registrasi
Registrasi Level 1 (program publik): nama depan, nama belakang, alamat email.

```
mcp__foxhound__fill_form → tab_id, fields: [
  { selector: "input[name='firstName']", value: "Mudhaxk" },
{ selector: "input[name='lastName']", value: "Security" },
{ selector: "input[name='email']", value: "[REDACTED-TEST-EMAIL]" },
... (adapt to actual form field names found on page)
]
```
- Juga set field username/nickname jika ada → `mudhaxk`
- Set password → gunakan password uji standar
- Jika CAPTCHA muncul → catat input-required (`notify.mjs -Type input`) dengan screenshot. Pengguna menyelesaikan manual.
- Jika verifikasi fidentity terpicu langsung → selesaikan. Ini pemeriksaan dokumen ID + selfie 90 detik.

### Step 3 — Verifikasi email
```
Read .claude/skills/email-inbox/SKILL.md
→ Poll inbox for verification email to [REDACTED-TEST-EMAIL]
→ Extract verification link
→ mcp__foxhound__navigate → verification link
```

### Step 4 — Verifikasi Level 2 (untuk program privat)
Setelah Level 1, Anda dapat mengakses program publik. Untuk program privat/butuh-login, Level 2 diperlukan:
- Tanggal lahir
- Kewarganegaraan
- Negara tempat tinggal utama
- Diverifikasi via panggilan video atau layanan ID eksternal (fidentity)

Langkah ini membutuhkan dokumen identitas asli pengguna. Catat input-required via notify.mjs jika perlu:
```powershell
node "$CLAUDE_PROJECT_DIR/.claude/tools/local/notify.mjs" \
-Type input -Target "gobugfree" \
-Reason "GoBugFree Level 2 verification requires ID document + video call. Complete at gobugfree.com/profile." \
-Action "Complete Level 2 identity verification for GoBugFree account."
```

### Step 5 — Tangkap cookie
```
mcp__foxhound__get_cookies → domain: gobugfree.com
→ Write JSON to .claude/cache/auth/gobugfree-cookies.json
```

### Step 6 — Transfer ke Caido (opsional)
Impor cookie ke Caido untuk panggilan API terautentikasi apa pun.

### Penggunaan Ulang Cookie
Pada sesi berikutnya, periksa `.claude/cache/auth/gobugfree-cookies.json`. Jika ada dan berumur < 30 hari, impor cookie via `mcp__foxhound__import_cookies` sebelum membuat request terautentikasi. Jika kedaluwarsa, jalankan ulang alur login Foxhound.

### Identitas registrasi
Gunakan `mudhaxk` sebagai username/nickname. Email: `[REDACTED-TEST-EMAIL]`.

---

Parse `$ARGUMENTS` untuk menentukan mode. Tanpa argumen → cetak referensi kode skill dan berhenti.

---

## Referensi Kode Skill (cetak saat tidak ada argumen)

```
SKILL CODE        WHAT IT TARGETS
────────────────────────────────────────────────────────────────────────────
auth              Auth lifecycle — login, OTP replay, session invalidation,
2FA bypass, password reset, token reuse, email-change ATO
idor              IDOR on any object — profile, org, team, project, resource,
invitation, batch operation, account settings
financial-idor    Financial object IDOR — payment, invoice, billing, wallet,
subscription, transaction, payout, order, balance
priv-esc          Privilege escalation — role injection, JWT claim tampering,
mass assignment, invite abuse, admin endpoint exposure
state             State corruption — multi-step flow abuse, sequence skip,
action reversal, concurrent mutation (Apple-style bugs)
oauth             OAuth/OIDC — PKCE downgrade, redirect URI bypass, token theft,
confused deputy, silent grant, cross-tenant auth
saml              SAML/enterprise SSO — XML injection, signature wrapping,
binding confusion, SP-initiated hijack, IdP bypass
race              Race conditions / TOCTOU — limit bypass, quota races,
concurrent writes, booking/coupon/voucher races
pii               Sensitive data exposure — healthcare, financial data,
KYC/identity docs, Swiss FADP / GDPR-regulated data
wide              Wide attack surface — wildcard domains, 5+ unique hosts,
multi-platform scope (web + mobile + API)
api               API-first programs — REST/GraphQL platforms, developer
APIs, microservice mesh, SaaS API surface
cspt              CSPT candidates — React/Next.js/Vue SPAs with fetch() using
router params, DOM-based path construction patterns

SHORTHAND
all               All 12 skill codes — ranked by peak-fit score
best              Same as "all" but outputs rich per-program briefs

EXAMPLES
/gobugfree                              → show this reference
/gobugfree match auth idor              → programs strong for auth + idor
/gobugfree match all                    → full specialization sweep, table output
/gobugfree match best                   → full sweep, detailed per-program briefs
/gobugfree search fintech               → keyword search
/gobugfree import swiss-life            → scaffold workspace from GoBugFree page
```

---

## Gambaran Platform

| Stat | Nilai |
|------|-------|
| Platform | GoBugFree (sebelumnya BugBountyHub) |
| HQ | Swiss |
| Diluncurkan | ~2023 |
| Program | ~5-20 aktif publik (kecil, tumbuh) |
| Rentang hadiah | CHF 100 – CHF 3,000 tipikal |
| Mata uang hadiah | CHF (Swiss Francs) |
| Verifikasi identitas | Wajib (fidentity, patuh FINMA) |
| Kerangka hukum | Hukum pidana Swiss Art. 143 & 143bis StGB |
| Triage | Didukung platform |
| API publik | Tidak |

GoBugFree adalah **platform regional yang niche**. Jangan berharap volume program sekelas HackerOne. Layak didaftari dan diperiksa secara berkala, tetapi waktu hunting utama harus diarahkan ke platform yang lebih besar. Kompetisi rendah dan perlindungan hukum Swiss adalah daya tarik utamanya.

---

## Gerbang Software-Only (WAJIB — jalankan sebelum skoring apa pun)

Sama seperti perintah platform lain. **HARD EXCLUDE** jika KETIGANYA:
1. Scope hanya berisi tipe non-software (hardware, firmware, iot, other)
2. Deskripsi hardware-primary
3. Tidak ada kata kunci permukaan software dalam deskripsi

Mengingat fokus Swiss/EU GoBugFree, sebagian besar program adalah software web/mobile. Pengecualian hardware seharusnya jarang.

---

## Model Skoring

Model skoring 12-skill yang sama seperti semua perintah platform. Gunakan sinyal dari:
1. Deskripsi program (dari halaman program publik)
2. Aset scope yang tercantum
3. Tabel hadiah dalam CHF

Tidak diperlukan suplemen kata kunci spesifik bahasa — program GoBugFree dalam bahasa Inggris atau Jerman. Kata kunci Jerman yang perlu diperhatikan:
- "Anmeldung" = login, "Passwort" = password, "Benutzer" = user
- "Zahlung" = payment, "Rechnung" = invoice, "Bestellung" = order
- "Organisation" = organization, "Team" = team, "Berechtigung" = permission
- "Gesundheit" = health, "Versicherung" = insurance, "Bank" = bank

---

## Skoring Komposit (rumus peak-fit yang sama)

Komposit = skor top-1 × 0.50 + skor top-2 × 0.30 + skor top-3 × 0.20.

---

## Pengumpulan Data: Halaman GoBugFree

### Tier 1 — Direktori program publik (PUBLIK, tanpa auth)

**URL:** `https://gobugfree.com/programs/`

Halaman ini mencantumkan SEMUA program — baik publik maupun yang butuh login. WebFetch menangkap HTML SSR penuh.

**Yang Anda dapatkan tanpa login:**
- Semua nama program, logo, dan deskripsi teaser
- ~60% program: detail publik penuh (scope, hadiah, aturan) — tautan dapat diakses langsung
- ~40% program: ditandai "Login required" — hanya teaser, detail scope digerbangi

**Cuplikan parse:**
```bash
curl -s "https://gobugfree.com/programs/" -o _tmp/gbf-directory.html
node -e "
const fs = require('fs');
const html = fs.readFileSync('_tmp/gbf-directory.html','utf8');
// Look for program cards — each card has a link, name, and possibly 'Login required' tag
// Extract hrefs matching /programs/<slug> or /programme/<slug>
const links = html.match(/href=\"\/(programs?|programme)\/[^\"]+\"/gi) || [];
const programs = [...new Set(links)].map(l => {
const slug = l.replace(/href=\"\//,'').replace(/\"/g,'');
return { slug, url: 'https://gobugfree.com/' + slug };
});
console.log(JSON.stringify(programs, null, 2));
"
```

### Tier 2 — Halaman program individual (PUBLIK untuk ~60%, digerbangi auth untuk ~40%)

**URL program publik:** `https://gobugfree.com/programs/<slug>/`
**Varian Jerman:** `https://gobugfree.com/programme/<slug>/`

Berisi (HTML SSR saat publik):
- Deskripsi program lengkap
- Tabel scope (domain, API, aplikasi mobile)
- Rentang hadiah per severity dalam CHF
- Target out-of-scope dan tipe kerentanan
- Aturan dan pembatasan pengujian
- Status program

**Program butuh-login:** Halaman detail redirect ke login atau menampilkan gerbang "Login required". Untuk ini, gunakan penjelajahan Foxhound-terautentikasi.

### Tier 3 — Halaman program terautentikasi (butuh auth — Foxhound)

Untuk ~40% program yang digerbangi login:
1. Impor cookie: `mcp__foxhound__import_cookies(jar: read from .claude/cache/auth/gobugfree-cookies.json)`
2. Navigasi: `mcp__foxhound__navigate → https://gobugfree.com/programs/<slug>`
3. Ekstrak: `mcp__foxhound__get_dom → format: "text"` untuk mendapatkan konten penuh yang dirender
4. Tulis ke `_tmp/gbf-<slug>-auth.html` untuk parsing

### Tier 4 — API terautentikasi (butuh auth — Foxhound)

Jika GoBugFree memiliki endpoint API internal:
1. Pasang hook: `mcp__foxhound__install_hooks(tab_id, ["xhr-fetch"])`
2. Telusuri program saat sudah login
3. Daftar tangkapan: `mcp__foxhound__list_xhr_fetch(tab_id)`
4. Cari panggilan API ke `gobugfree.com/api/` atau serupa

### Program yang diketahui (daftar seed)

Mulai dengan program GoBugFree yang diketahui ini untuk penemuan:
- `gobugfree.com/programs/bbh` — platform GoBugFree sendiri (bounty self-hosted, CHF 100-3,000)
- Publik (tanpa login): Threema, Swiss Bankers, Republik AG, BDO Switzerland, Abacus Research, fidentity, netplus.ch SA
- Beberapa VDP: Cyberunity, fortControl, placeB, Rieter, BCN, ylah, Hypotheke.ch, synedra, univote
- Butuh-login: SUVA, SRF, Raiffeisen, BLS AG, dan ~10+ lainnya

---

## Anggaran WebFetch

| Mode | Maks panggilan WebFetch | Strategi |
|------|-------------------|----------|
| `match <codes>` | 10 | Coba temukan halaman listing → detail-fetch semua program yang ditemukan |
| `match all` | 15 | Penemuan + detail-fetch semua program publik |
| `match best` | 15 | Sama seperti `all` — jumlah program kecil berarti kita dapat detail-fetch semuanya |
| `search <keyword>` | 8 | Web search untuk program GoBugFree yang cocok dengan keyword |
| `import <slug>` | 2 | 1 halaman program + 1 halaman blog/pengumuman |

- Maks 4 panggilan WebFetch paralel per pesan tool.
- **Platform kecil = anggaran kecil.** Jangan bakar panggilan WebFetch mencari program yang tidak ada.
- Gunakan `_tmp/gbf-<slug>.html` untuk dump halaman.

---

## Mode: `match <skill-codes | all | best>`

**Langkah 1 — Coba temukan direktori program**
Ambil URL ini secara paralel:
- `https://gobugfree.com/programs/`
- `https://gobugfree.com/for-security-heroes`
- `https://gobugfree.com/go-bug-bounty-en`

**Langkah 2 — Jika direktori tidak ditemukan, gunakan web search**
Cari `site:gobugfree.com/programs/` untuk menemukan halaman program individual. Susun daftarnya.

**Langkah 3 — Perluas `all` / `best`** ke set 12 kode lengkap.

**Langkah 4 — Terapkan gerbang software-only.** Kemungkinan tidak ada pengecualian di platform ini.

**Langkah 5 — Detail fetch SEMUA program yang ditemukan** (jumlahnya kecil — maks 5-20).

**Langkah 6 — Skor dan beri peringkat.** Terapkan model skoring penuh.

**Langkah 7 — Output**

Untuk `match <specific codes>` — tabel:
```
## GoBugFree Match — auth, idor  (X programs found · Y excluded · Z scored)

| # | Program | Score | Max Reward | Scope | Top skills | Key signals | Slug |
|---|---------|-------|------------|-------|------------|-------------|------|
| 1 | Swiss Corp Platform | 78 | CHF 2,000 | 3 web | auth(82) idor(70) | /auth, /account, multi-role portal | swiss-corp |
...

To import: /gobugfree import <slug>
```

Untuk `match all` — tabel dengan skor komposit.

Untuk `match best` — brief kaya per-program:
```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
#1 · Swiss Fintech SaaS                                    [swiss-fintech]
Max reward: CHF 3,000 (~$3,300) | 4 web + 2 API assets
Composite: 82  Peak skills: financial-idor (88) · auth (76) · idor (68)

Why it matches:
→ B2B payment platform — invoices, transactions, multi-tenant
→ /api/v1/invoices/{id}, /api/v1/accounts/{id} in scope
→ OAuth2 + 2FA described in security section
→ Swiss FADP-regulated — sensitive financial data

What it IS: B2B invoicing and payment SaaS for Swiss SMEs.
What it's NOT: No hardware. Pure web + API platform.
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

Jika **nol program ditemukan** setelah semua upaya penemuan:
```
## GoBugFree Match — auth, idor

⚠ No public programs discovered. GoBugFree appears to have no public program directory.
Known program: GoBugFree self-hosted (gobugfree.com/programs/bbh) — CHF 100-3,000.

Try: /gobugfree import bbh
Or check back later — the platform is growing.
```

---

## Mode: `search <keyword>`

1. Coba URL penemuan dulu untuk menemukan listing program.
2. Jika tidak ada direktori, gunakan web search: `site:gobugfree.com <keyword>` untuk menemukan program yang cocok.
3. Terapkan gerbang software-only.
4. Skor program yang cocok.
5. Tampilkan top 15 (atau semua jika lebih sedikit).

Output:
```
## GoBugFree Search — "fintech"  (X matched)

| # | Program | Max Reward | Scope | Match context | Slug |
|---|---------|------------|-------|--------------|------|
| 1 | Acme Payments | CHF 2,500 | 3 web | "payment platform for Swiss banks..." | acme-pay |
...

To import: /gobugfree import <slug>
```

---

## Mode: `import <slug>`

1. **Ambil halaman program:** `https://gobugfree.com/programs/<slug>/`
2. **Jika 404**, coba `https://gobugfree.com/programme/<slug>/` (varian URL Jerman).

3. **Parse HTML SSR.** Ekstrak:

| field import-program | Sumber di halaman |
|---------------------|----------------|
| `program_name` | `<title>` atau `<h1>` halaman |
| `slug` | `<slug>` dari URL |
| `platform` | `"GoBugFree"` |
| `program_url` | `"https://gobugfree.com/programs/<slug>/"` |
| `description` | Bagian gambaran umum program (2-3 paragraf pertama) |
| `in_scope_web` | Domain yang tercantum, wildcard, URL |
| `in_scope_api` | Endpoint API jika tercantum terpisah |
| `in_scope_mobile_android` | Referensi "Android" / "Google Play" |
| `in_scope_mobile_ios` | Referensi "iOS" / "App Store" |
| `in_scope_other` | Target non-web/API/mobile apa pun |
| `out_of_scope` | Bagian OOS — domain, tipe vuln, pembatasan |
| `rewards` | Tabel hadiah dalam CHF — tier Critical/High/Medium/Low |
| `restrictions` | Klausa "Do not", "forbidden", "prohibited", "not allowed" |
| `company_name` | Perusahaan di balik program |
| `language` | `"English"` atau `"German"` atau `"Mixed EN/DE"` |

### CHF Reward Parsing

Program GoBugFree biasanya menerbitkan hadiah dalam format ini:
```
Critical:  CHF 2,000 – 3,000
High:      CHF 1,000 – 2,000
Medium:    CHF 500 – 1,000
Low:       CHF 100 – 500
```

Parse setiap tier. Simpan jumlah CHF dan perkiraan setara USD (×1.10). Catat kurs konversi.

Jika halaman program tidak mencantumkan hadiah eksplisit, periksa frasa seperti "rewards based on severity", "bounty awarded", atau "compensation". Jika hadiah disebut tanpa jumlah → **Tier C (reward-eligible but unknown range)**.

4. Setelah field diekstrak, **lanjutkan dengan semua langkah dari `/import-program`** — klasifikasi hadiah Step 0 hingga ringkasan Step 5.

5. Setelah scaffold selesai:
```powershell
node "$CLAUDE_PROJECT_DIR/.claude/tools/local/notify.mjs" \
-Type notification -Target "<slug>" \
-Message "Imported GoBugFree program: <name> | Max: CHF <maxReward> (~$<usd>) | <scopeCount> assets | Swiss platform"
```

---

## Penanganan Error

- **Tidak ada direktori program ditemukan:** Diharapkan. GoBugFree kecil. Gunakan web search untuk menemukan program individual. Tandai di output: "⚠ No directory — discovered X programs via web search."
- **Halaman program individual 404:** Coba varian URL Jerman (`/programme/<slug>/`). Jika keduanya 404, program mungkin privat/invite-only atau slug salah.
- **Teks Jerman di halaman program:** Gunakan konteks dan kata kunci teknis (API, OAuth, Login) untuk skoring. Tidak perlu terjemahan penuh untuk skoring — pencocokan kata kunci bekerja lintas bahasa.
- **Semua hasil dikecualikan oleh gerbang software:** Tidak mungkin di platform ini. Laporkan jumlahnya.
- **Nol program ditemukan setelah semua penemuan:** Laporkan dengan jujur. Ini platform kecil — nol program publik saat scan mungkin terjadi. Sarankan memeriksa kembali bulanan.

## Catatan Khusus GoBugFree

- **Platform kecil, kompetisi rendah, volume rendah.** GoBugFree bukan lahan hunting utama — ini platform pelengkap.
- **Safe harbor hukum Swiss benar-benar berharga.** Kerangka Art. 143/143bis StGB Swiss memberikan perlindungan hukum kuat bagi ethical hacker. Ini cakupan hukum lebih baik daripada yang ditawarkan sebagian besar platform.
- **Verifikasi identitas wajib.** Harus menyelesaikan verifikasi fidentity (dokumen ID + selfie, ~90 detik) sebelum hunting. Ini mengurangi kompetisi lebih jauh — lebih sedikit peneliti yang menyelesaikan verifikasi.
- **Program self-hosted adalah target paling andal.** GoBugFree menjalankan bug bounty sendiri di `gobugfree.com/programs/bbh` — hadiah CHF 100-3,000. Bagus untuk kemenangan cepat sambil menunggu lebih banyak program.
- **Periksa blog.** `gobugfree.com/blog/` mengumumkan program baru. Set pengingat kalender untuk memeriksa bulanan.
- **Payout CHF.** Rekening bank Swiss paling mudah. Periksa apakah mereka mendukung Wise, PayPal, atau crypto untuk peneliti internasional.
- **Tidak ada API publik.** Scraping HTML SSR murni. Pada skala platform ini, itu cukup.
- **Platform yang tumbuh.** GoBugFree aktif meng-onboard perusahaan. Jumlah program harus bertambah seiring waktu.
