---
description: Riset program publik Standoff 365 — cocok dengan skill, difilter hanya software/web/API. Kode skill: auth · idor · financial-idor · priv-esc · state · oauth · saml · race · pii · wide · api · cspt — atau gunakan "all" untuk sweep spesialisasi penuh.
argument-hint: "match <skill-code(s) | all | best> | search <keyword> | import <slug> | (no args = skill code reference)"
---

# Peneliti Program Standoff 365

Standoff 365 adalah platform bug bounty terbesar di Rusia, dimiliki oleh Positive Technologies. Semua data di-scrape dari halaman publik di `bugbounty.standoff365.com`. Penelusuran program bersifat publik — tidak diperlukan autentikasi untuk melihat daftar program. Registrasi diperlukan untuk mengirim laporan.

⚠ **Peringatan platform:**
- **Bahasa utama adalah Rusia.** Deskripsi program, scope, dan aturan biasanya dalam bahasa Rusia. Terjemahan bahasa Inggris tersedia di path `/en-US/` tetapi mungkin tidak lengkap.
- **Hadiah dalam RUB (₽).** Konversi mental: ₽1M ≈ $11,000 USD (pada ~90 RUB/USD).
- **Gesekan pembayaran.** Penduduk non-Rusia mungkin menghadapi masalah menerima pembayaran RUB. Periksa apakah ada opsi crypto atau dompet perantara.
- **Kesadaran sanksi.** Beberapa program mungkin melibatkan entitas yang terkena sanksi. Verifikasi sebelum hunting.

---

## Penyiapan Akun Pertama Kali (Foxhound — sekali saja)

Program dapat ditelusuri secara publik tanpa login, tetapi Anda membutuhkan akun untuk mengirim laporan dan mengakses detail program privat. Buat akun sekali, tangkap cookie, gunakan ulang selamanya.

### Step 1 — Navigasi ke portal hacker
```
mcp__foxhound__navigate → https://bugbounty.standoff365.com/en-US/hacker/
```

### Step 2 — Temukan dan klik tautan registrasi
Cari "Register" / "Sign Up" / "Регистрация" di portal hacker. Halaman registrasi mungkin di:
- `https://bugbounty.standoff365.com/en-US/register/`
- Atau dipicu dengan mengklik "Select program" → lalu diminta mendaftar

### Step 3 — Isi formulir registrasi
Gunakan `fill_form` Foxhound:
```
mcp__foxhound__fill_form → tab_id, fields: [
  { selector: "input[name='email']", value: "[REDACTED-TEST-EMAIL]" },
{ selector: "input[name='username']", value: "mudhaxk" },
{ selector: "input[name='first_name']", value: "Mudhaxk" },
{ selector: "input[name='last_name']", value: "Security" },
... (adapt to actual form fields found on page)
]
```
- Jika CAPTCHA muncul → catat input-required (`notify.mjs -Type input`) dengan screenshot. Pengguna menyelesaikan CAPTCHA secara manual.
- Jika verifikasi telepon diperlukan → tandai untuk pengguna. Platform Rusia terkadang memerlukan verifikasi SMS.

### Step 4 — Verifikasi email
```
Read .claude/skills/email-inbox/SKILL.md
→ Poll inbox for verification email to [REDACTED-TEST-EMAIL]
→ Extract verification link
→ mcp__foxhound__navigate → verification link
```

### Step 5 — Tangkap cookie
```
mcp__foxhound__get_cookies → domain: bugbounty.standoff365.com
→ Write JSON to .claude/cache/auth/standoff365-cookies.json
```

### Step 6 — Transfer ke Caido (opsional, untuk pengujian API)
```
Import cookies into Caido for subsequent API calls to Standoff 365 internal endpoints.
```

### Penggunaan Ulang Cookie
Pada sesi berikutnya, periksa `.claude/cache/auth/standoff365-cookies.json`. Jika ada dan berumur < 30 hari, impor cookie via `mcp__foxhound__import_cookies` sebelum membuat request terautentikasi. Jika kedaluwarsa, jalankan ulang alur penyiapan Foxhound.

### Identitas registrasi
Gunakan `mudhaxk` sebagai username di mana-mana. Email: `[REDACTED-TEST-EMAIL]`.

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
KYC/identity docs, personal data (Russian FZ-152 law)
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
/standoff365                              → show this reference
/standoff365 match auth idor              → programs strong for auth + idor
/standoff365 match all                    → full specialization sweep, table output
/standoff365 match best                   → full sweep, detailed per-program briefs
/standoff365 search bank                  → keyword search (English or Russian)
/standoff365 import vk-com                → scaffold workspace from Standoff page
```

---

## Gerbang Software-Only (WAJIB — jalankan sebelum skoring apa pun)

Sama seperti perintah platform lain. **HARD EXCLUDE** jika KETIGANYA:
1. Scope hanya berisi tipe non-software (hardware, firmware, iot, other)
2. Deskripsi hardware-primary
3. Tidak ada kata kunci permukaan software dalam deskripsi

Padanan kata kunci Rusia untuk deteksi permukaan software:
- "веб-приложение" / "веб-портал" / "веб-сайт" = web app / portal / site
- "мобильное приложение" = mobile app
- "API" / "REST" / "GraphQL" = API
- "личный кабинет" = personal account/dashboard
- "облачная платформа" = cloud platform
- "интернет-банк" / "онлайн-банк" = online banking

---

## Model Skoring

Model skoring 12-skill yang sama seperti `/bugcrowd`, `/hackerone`, dan `/ywh`. Gunakan sinyal dari:
1. Deskripsi program (teks Rusia — gunakan pencocokan kata kunci dalam bahasa Rusia dan Inggris)
2. Aset scope yang tercantum di halaman program
3. Tabel hadiah dalam RUB

**Suplemen kata kunci Rusia untuk skoring:**

**auth** — kata kunci Rusia: "авторизация", "аутентификация", "вход", "регистрация", "пароль", "OTP", "2FA", "MFA", "сессия", "токен", "JWT", "OAuth", "SAML", "SSO", "личный кабинет" → +8 masing-masing (cap 56, digabung dengan kata kunci Inggris)

**idor** — kata kunci Rusia: "профиль", "организация", "команда", "проект", "документ", "пользователь", "участник", "tenant", "доступ", "данные пользователя", "личные данные" → +7 masing-masing (cap 49, digabung dengan Inggris)

**financial-idor** — kata kunci Rusia: "платёж", "платеж", "счёт", "счет", "транзакция", "кошелёк", "кошелек", "финансы", "банк", "карта", "перевод", "пополнение", "вывод", "баланс", "заказ", "покупка", "корзина", "чекаут", "оплата", "подписка" → +10 masing-masing (cap 70)

**priv-esc** — kata kunci Rusia: "админ", "роль", "права", "доступ", "разрешение", "организация", "компания", "сотрудник", "клиент", "RBAC", "модератор" → +10 masing-masing (cap 60)

**state** — kata kunci Rusia: "бизнес-процесс", "рабочий процесс", "заказ", "бронирование", "оформление", "одобрение", "заявка", "согласование", "жизненный цикл" → +12 masing-masing (cap 60)

**pii** — kata kunci Rusia: "персональные данные", "ФЗ-152", "паспорт", "СНИЛС", "ИНН", "медицина", "здравоохранение", "KYC", "верификация", "идентификация", "биометрия" → +15 masing-masing (cap 75)

**wide** — skoring sinyal yang sama (jumlah scope, wildcard, keragaman tipe)

---

## Skoring Komposit (rumus peak-fit yang sama)

Komposit = skor top-1 × 0.50 + skor top-2 × 0.30 + skor top-3 × 0.20.

---

## Pengumpulan Data: Halaman Standoff 365

Standoff 365 adalah SPA React. Penelusuran program publik terbuka — tanpa auth. WebFetch menangkap shell SSR dan state JSON yang tertanam.

### Tier 1 — Halaman daftar program (PUBLIK, tanpa auth)

**URL:** `https://bugbounty.standoff365.com/en-US/programs` (Inggris) atau `/ru-US/programs` (Rusia)
**Portal hacker:** `https://bugbounty.standoff365.com/en-US/hacker/` — menampilkan program unggulan + tautan "More programs"

Halaman daftar menampilkan kartu program. WebFetch menangkap shell SSR awal. Cari:
- Nama dan slug program di tag `<a>`
- Rentang hadiah yang ditampilkan di kartu
- Status program (aktif/nonaktif)
- Indikator jumlah scope

**Sumber data alternatif — agregator bbradar.io:**
`bbradar.io` mengagregasi program Standoff 365. Mungkin menyediakan JSON terstruktur. Gunakan sebagai fallback jika halaman utama mengembalikan data sparse.

### Tier 2 — Halaman program individual (PUBLIK, tanpa auth)

**URL:** `https://bugbounty.standoff365.com/en-US/programs/<slug>/`

Berisi:
- Deskripsi program lengkap (Rusia + terjemahan Inggris opsional)
- Tabel scope (domain, API, aplikasi mobile)
- Rentang hadiah per severity
- Aturan dan pembatasan
- Statistik program (laporan dikirim, diterima, rata-rata pembayaran)
- Daftar out-of-scope

### Tier 3 — Endpoint API terautentikasi (butuh auth — cookie Foxhound)

SPA React memanggil endpoint API internal yang memerlukan autentikasi. Setelah login via Foxhound, tangkap dan periksa panggilan ini:

**Cara menemukan endpoint API internal:**
1. Navigasi ke halaman program di Foxhound saat sudah login
2. Pasang hook xhr-fetch: `mcp__foxhound__install_hooks(tab_id, ["xhr-fetch"])`
3. Telusuri program → tangkap panggilan XHR/fetch di `mcp__foxhound__list_xhr_fetch`
4. Cari panggilan API ke `bugbounty.standoff365.com/api/` atau serupa

**Pola yang diketahui untuk dicoba:**
- `GET /api/programs` — daftar program (JSON terstruktur)
- `GET /api/programs/<slug>` — detail program (JSON terstruktur)
- `GET /api/programs/<slug>/scope` — aset scope
- Endpoint GraphQL di `/api/graphql` (umum untuk SPA React)

Setelah ditemukan, gunakan endpoint ini dengan Caido + cookie yang diimpor untuk ekstraksi data program yang efisien.

### Tier 4 — Data halaman terautentikasi (butuh auth — Foxhound)

Setelah login, beberapa halaman program mungkin menampilkan data lebih kaya (scope privat, program bonus, statistik internal). Jika halaman publik terlihat sparse, coba tampilan Foxhound-terautentikasi:
1. Impor cookie dari `.claude/cache/auth/standoff365-cookies.json`
2. `mcp__foxhound__navigate` ke halaman program saat terautentikasi
3. `mcp__foxhound__get_dom` untuk mengekstrak konten halaman yang dirender penuh

---

## Anggaran WebFetch

| Mode | Maks panggilan WebFetch | Strategi |
|------|-------------------|----------|
| `match <codes>` | 20 | Ambil halaman daftar → skor first-pass → detail-fetch top 15 halaman program |
| `match all` | 30 | Ambil daftar + detail-fetch top 25 |
| `match best` | 30 | Daftar penuh + detail-fetch top 25 untuk brief per-program |
| `search <keyword>` | 15 | Ambil daftar, filter client-side, detail-fetch top 10 kecocokan |
| `import <slug>` | 3 | 1 halaman program + hingga 2 sub-halaman |

- Maks 4 panggilan WebFetch paralel per pesan tool.
- Halaman teks Rusia lebih besar — perkirakan 80-150KB per halaman program.
- Gunakan `_tmp/s365-<slug>.html` untuk dump halaman.

---

## Mode: `match <skill-codes | all | best>`

**Langkah 1 — Ambil daftar program**
Ambil `https://bugbounty.standoff365.com/en-US/programs` via WebFetch. Jika halaman Inggris mengembalikan data sparse, ambil juga versi Rusia di `/ru-US/programs`. Parse semua kartu program yang terlihat.

**Langkah 2 — Periksa juga bbradar.io**
Ambil `https://bbradar.io` untuk mendapatkan data program Standoff 365 teragregasi (mungkin memiliki data terstruktur lebih kaya daripada shell SSR).

**Langkah 3 — Perluas `all` / `best`** ke set 12 kode lengkap. Gunakan komposit peak-fit.

**Langkah 4 — Terapkan gerbang software-only.** Sebagian besar program Standoff adalah web/mobile — sedikit yang hardware-only.

**Langkah 5 — Skor first-pass** pada data daftar (nama + tagline + rentang hadiah + jumlah scope). Ambil top 25.

**Langkah 6 — Detail fetch** kandidat teratas dari halaman program individual. Parse scope, hadiah, aturan.

**Langkah 7 — Re-skoring dengan data penuh.** Terapkan suplemen kata kunci Rusia. Peringkat akhir: top 15.

**Langkah 8 — Output**

Untuk `match <specific codes>` — tabel:
```
## Standoff 365 Match — auth, idor  (X found · Y excluded · Z detail-scored)

| # | Program | Score | Max Reward | Scope | Top skills | Key signals | Slug |
|---|---------|-------|------------|-------|------------|-------------|------|
| 1 | Ozon | 88 | ₽1M | 5 web + 3 api | idor(92) financial-idor(85) | /api/v2/orders/{id}, e-commerce, multi-role RBAC | ozon |
...

To import: /standoff365 import <slug>
```

Untuk `match all` — tabel dengan skor komposit, 3 skill puncak.

Untuk `match best` — brief kaya per-program:
```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
#1 · Ozon                                                  [ozon]
Max reward: ₽1,000,000 (~$11K) | 5 web + 3 API assets
Composite: 88  Peak skills: idor (92) · financial-idor (85) · priv-esc (72)

Why it matches:
→ E-commerce platform — orders, payments, personal accounts
→ /api/v2/orders/{id}, /api/v2/profile — classic IDOR surface
→ Multi-role: buyer, seller, warehouse, support — priv-esc goldmine
→ 349 accepted reports — active program, proven payouts

What it IS: Russia's #1 e-commerce marketplace. Web + mobile + seller API.
What it's NOT: No hardware. Pure software + logistics platform.
⚠ Russian-language primary. RUB payouts.
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

**"What it IS / What it's NOT"** wajib di mode `best`. Sertakan flag `⚠ Russian-language` dan `⚠ RUB payouts`.

---

## Mode: `search <keyword>`

1. Ambil halaman daftar (EN + RU jika perlu).
2. Terapkan gerbang software-only.
3. Filter: nama atau deskripsi program mengandung keyword (case-insensitive). Coba padanan kata kunci Inggris dan Rusia:
- "bank" → juga coba "банк"
- "payment" → juga coba "платёж", "платеж", "оплата"
- "shop" → juga coba "магазин", "маркетплейс"
- "social" → juga coba "соцсеть", "социальный"
- "health" → juga coba "медицина", "здоровье"
4. Urutkan berdasarkan hadiah maks menurun.
5. Tampilkan top 15.

Output:
```
## Standoff 365 Search — "bank"  (X matched after software filter)

| # | Program | Max Reward | Scope | Match context | Slug |
|---|---------|------------|-------|--------------|------|
| 1 | T-Bank | ₽1M | 8 web + 6 api | "онлайн-банк, личный кабинет, API..." | t-bank |
...

To import: /standoff365 import <slug>
```

---

## Mode: `import <slug>`

1. **Ambil halaman program Inggris:** `https://bugbounty.standoff365.com/en-US/programs/<slug>/`
2. **Ambil juga versi Rusia** untuk data lebih kaya: `https://bugbounty.standoff365.com/ru-US/programs/<slug>/`
3. **Parse HTML halaman.** Ekstrak:

| field import-program | Sumber di halaman |
|---------------------|----------------|
| `program_name` | `<title>` atau `<h1>` halaman |
| `slug` | `<slug>` dari URL |
| `platform` | `"Standoff365"` |
| `program_url` | `"https://bugbounty.standoff365.com/en-US/programs/<slug>/"` |
| `description` | Bagian gambaran umum program (terjemahkan dari Rusia jika perlu) |
| `in_scope_web` | Domain/URL yang tercantum di tabel scope di bawah "Web" / "Веб-сайт" |
| `in_scope_api` | Endpoint API: "API" / "REST" / "GraphQL" atau path `/api/` |
| `in_scope_mobile_android` | Referensi "Android" / "Google Play" / ".apk" |
| `in_scope_mobile_ios` | Referensi "iOS" / "App Store" / "TestFlight" |
| `in_scope_other` | Source code, executable, target lain |
| `out_of_scope` | Bagian out-of-scope |
| `rewards` | Tabel hadiah dalam RUB — parse rentang severity-ke-bounty |
| `restrictions` | Aturan pengujian — ekstrak tindakan yang dilarang |
| `avg_payout` | Jika diterbitkan di halaman (Standoff sering menampilkannya) |
| `reports_accepted` | Statistik "Принято отчетов" / "Reports accepted" |
| `language` | `"Russian (primary), English (partial)"` |
| `payment_currency` | `"RUB"` |

4. **Konversi hadiah:** Simpan jumlah RUB dan perkiraan setara USD (÷90). Catat kurs konversi dan tanggal di `special_notes`.

5. Setelah field diekstrak, **lanjutkan dengan semua langkah dari `/import-program`** — klasifikasi hadiah Step 0 hingga ringkasan Step 5.

6. Setelah scaffold selesai:
```powershell
node "$CLAUDE_PROJECT_DIR/.claude/tools/local/notify.mjs" \
-Type notification -Target "<slug>" \
-Message "Imported Standoff 365 program: <name> | Max: ₽<maxReward> (~$<usd>) | <scopeCount> assets | ⚠ RUB payouts, Russian-language"
```

---

## Penanganan Error

- **Halaman daftar mengembalikan kosong/sparse:** Standoff 365 adalah SPA React. Shell SSR mungkin tipis. Coba: (a) versi Rusia `/ru-US/`, (b) `bbradar.io` sebagai fallback agregator, (c) URL halaman program langsung untuk program yang diketahui.
- **Halaman program individual 404:** Slug mungkin berbeda antara versi EN/RU. Coba keduanya.
- **Masalah rendering teks Rusia:** Beberapa karakter Rusia mungkin tampak kacau di output WebFetch. Gunakan halaman `/ru-US/` dengan petunjuk encoding UTF-8. Jika teks tidak terbaca, tandai untuk review manual.
- **Semua hasil dikecualikan oleh gerbang software:** Laporkan jumlahnya. Sebagian besar program Standoff adalah software — ini seharusnya jarang.
- **Nol kecocokan setelah skoring:** Perluas — gunakan `all` atau coba padanan kata kunci Rusia.

## Catatan Khusus Standoff 365

- **400+ program sejak peluncuran, 24K+ laporan dikirim, 100+ program publik aktif.** Ini platform yang substansial.
- **Hanya ~250-300 hunter aktif.** Kompetisi jauh lebih rendah daripada H1/Bugcrowd/Intigriti.
- **Program teratas berdasarkan volume:** Wildberries (621 diterima), Ozon (349), T-Bank (291), Kontur (247), VK (81). Ini target dengan kecepatan tertinggi.
- **VK menawarkan hingga ₽10M** — hadiah program tunggal tertinggi di platform.
- **Rata-rata pembayaran ~₽65,000 (~$720)** — sebanding dengan program Bugcrowd kelas menengah.
- **Permukaan e-commerce/auth Rusia ideal untuk skillset kami.** Ozon, Wildberries, dan T-Bank semuanya memiliki alur auth kompleks, sistem multi-role, transaksi finansial, dan API.
- **Hambatan bahasa nyata tetapi dapat dikelola.** Google Translate berfungsi untuk deskripsi program Rusia. Istilah teknis kunci (API, OAuth, JWT, IDOR) bersifat universal.
- **Infrastruktur pembayaran:** Periksa apakah pembayaran ke akun non-Rusia layak sebelum menginvestasikan waktu hunting signifikan. Crypto atau dompet perantara mungkin menjadi opsi.
- **Tidak ada API publik.** Berbeda dari YWH (REST API) dan Bugcrowd (JSON direktori), Standoff 365 memerlukan scraping halaman.
- **bbradar.io** adalah agregator berguna yang mengindeks program Standoff 365 bersama platform lain. Gunakan sebagai suplemen penemuan.
