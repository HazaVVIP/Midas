---
description: Riset program publik Bugcrowd — cocok dengan skill, difilter hanya software/web/API, dengan skoring detail-fetch. Kode skill: auth · idor · financial-idor · priv-esc · state · oauth · saml · race · pii · wide · api · cspt — atau gunakan "all" untuk sweep spesialisasi penuh.
argument-hint: "match <skill-code(s) | all | best> | search <keyword> | import <slug> | (no args = skill code reference)"
---

# Peneliti Program Bugcrowd

Semua data diambil dari endpoint publik Bugcrowd. Tidak diperlukan autentikasi untuk semua ini:
- Directory JSON API (WebFetch): `programs?format=json&page=N&limit=50`
- Halaman program individual (curl): SSR HTML dengan `data-api-endpoints` dan `data-props` tertanam
- Changelog JSON (curl): `/engagements/<slug>/changelog/<id>.json` — brief lengkap + scope + hadiah
- Sub-endpoint JSON (WebFetch): statistics, scope_ranks, announcements, hall_of_fames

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
pii               Sensitive data exposure — healthcare (HIPAA/GDPR), financial
data, KYC/identity docs, children's data (COPPA/Art.8)
wide              Wide attack surface — wildcard domains, 5+ unique hosts,
multi-platform scope (web + mobile + API)
api               API-first programs — REST/GraphQL/gRPC platforms, developer
APIs, microservice mesh, SaaS API surface
cspt              CSPT candidates — React/Next.js/Vue SPAs with fetch() using
router params, DOM-based path construction patterns

SHORTHAND
all               All 12 skill codes — ranked by peak-fit score (best match for
ANY of your specializations, not average across all)
best              Same as "all" but outputs rich per-program briefs instead of
a table — use this when you want to actually pick a target

EXAMPLES
/bugcrowd                              → show this reference
/bugcrowd match auth idor              → programs strong for auth + idor
/bugcrowd match all                    → full specialization sweep, table output
/bugcrowd match best                   → full sweep, detailed per-program briefs
/bugcrowd search fintech               → keyword search
/bugcrowd import example-com           → scaffold workspace from Bugcrowd page
```

---

## Gerbang Software-Only (WAJIB — jalankan sebelum skoring apa pun)

**Filter ini tidak dapat ditawar.** Hanya program software, web, mobile, dan network-facing yang masuk scope untuk pengujian. Hardware, firmware, dan perangkat fisik dikecualikan kecuali juga mengekspos permukaan software yang memenuhi syarat.

### Kriteria pengecualian — HARD EXCLUDE program jika KETIGANYA benar:

1. **Tipe scope HANYA berisi tipe non-software**: daftar scope program tidak memiliki entri `web`, `api`, `mobile-android`, `mobile-ios`, `executable`, atau `source-code` — hanya `hardware`, `firmware`, `iot`, `other`, atau varian fisik.

2. **Deskripsi hardware-primary**: deskripsi terutama menjelaskan perangkat fisik, firmware tertanam, atau peralatan industri (BUKAN dashboard web, API, atau app yang kebetulan terhubung ke hardware).

3. **Tidak ada permukaan software disebutkan**: deskripsi tidak memuat satu pun dari ini → "web portal", "web app", "dashboard", "REST API", "GraphQL", "mobile app", "iOS", "Android", "SaaS", "cloud platform", "management console", "web interface", "developer API".

### JANGAN exclude jika salah satu berikut berlaku:
- Scope mencakup setidaknya satu entri `web`, `api`, `mobile-android`, `mobile-ios`, `executable`, atau `source-code` → simpan (uji permukaan software)
- Deskripsi menyebut web portal, dashboard, atau API meskipun hardware adalah produk utama → simpan
- Program adalah cloud platform, tool SaaS, atau layanan jaringan yang menyebut hardware secara insidental → simpan
- Tipe scope adalah `other` tetapi deskripsi jelas tentang software → simpan

### Kata kunci sinyal pengecualian (gunakan untuk menandai kandidat untuk review, bukan auto-exclude sendiri):
Istilah hardware-primary: "firmware", "IoT device", "embedded system", "smart lock", "smart camera", "wearable device", "medical device hardware", "industrial controller", "SCADA", "PLC", "router firmware", "smart home hub", "automotive ECU", "vehicle firmware", "printer firmware", "physical security"

---

## Model Skoring

### Skor skill (0–100 per kode skill)

Skor setiap program untuk setiap skill yang diminta. Gunakan sinyal dari:
1. Deskripsi program (dari halaman publik)
2. Aset scope + tipe scope (dari halaman publik)
3. Tabel hadiah (hadiah lebih tinggi di vertikal relevan = sinyal lebih kuat untuk `pii` dan `financial-idor`)

**auth** — sinyal (cap di 100):
- Kata kunci deskripsi: login, authentication, SSO, MFA, 2FA, OTP, "password reset", OAuth, SAML, session, JWT, token, "account management", "user management", "access control", identity, "sign in", "sign up" → +8 masing-masing (cap 56)
- Fragmen URL scope: /auth, /login, /oauth, /sso, /account, /session, /token, /forgot, /reset, /verify, /2fa, /mfa, /password → +6 masing-masing (cap 42)
- Bonus: scope mencakup aset web atau API → +10

**idor** — sinyal:
- Kata kunci deskripsi: profile, organization, team, resource, collaboration, workspace, project, document, "user data", "account data", "object", entity, record, member, tenant, "shared data" → +7 masing-masing (cap 49)
- Fragmen URL scope: /api/, /v1/, /v2/, /profile, /account, /org, /team, /user, /member, /project, /document, /resource → +7 masing-masing (cap 49)
- Scope mencakup tipe target API → +15; mencakup web → +10

**financial-idor** — sinyal:
- Kata kunci deskripsi: payment, invoice, billing, subscription, financial, transaction, order, payout, revenue, fintech, bank, wallet, money, commerce, checkout, "payment gateway", ledger → +10 masing-masing (cap 70)
- Fragmen URL scope: /payment, /invoice, /billing, /order, /transaction, /payout, /wallet, /checkout, /refund, /transfer, /balance → +10 masing-masing (cap 50)
- Cap total di 100

**priv-esc** — sinyal:
- Kata kunci deskripsi: admin, role, permission, privilege, organization, enterprise, workspace, tenant, "access level", "user management", "team management", "multi-tenant", "role-based", RBAC → +10 masing-masing (cap 60)
- Fragmen URL scope: /admin, /manage, /role, /permission, /settings/users, /settings/team, /internal, /superadmin → +10 masing-masing (cap 50)
- Cap total di 100

**state** — sinyal:
- Kata kunci deskripsi: workflow, "multi-step", reservation, booking, checkout, approval, request, process, lifecycle, "order management", pipeline, wizard, flow → +12 masing-masing (cap 60)
- Scope mencakup web DAN API → +20
- Jumlah aset scope > 3 → +20

**oauth** — sinyal:
- Kata kunci deskripsi: OAuth, OIDC, "OpenID", "social login", "third-party login", "Google login", "GitHub login", "Microsoft login", "sign in with", SSO, "identity provider", federation → +15 masing-masing (cap 75)
- Fragmen URL scope: /oauth, /auth/google, /auth/github, /auth/microsoft, /.well-known/openid-configuration, /connect, /authorize, /callback → +10 masing-masing (cap 50)
- Cap total di 100

**saml** — sinyal:
- Kata kunci deskripsi: SAML, "enterprise SSO", LDAP, "Active Directory", "identity provider", "service provider", "SP-initiated", IdP, federation, "single sign-on" → +20 masing-masing (cap 80)
- Fragmen URL scope: /saml, /sso, /acs, /metadata, /adfs, /idp → +15 masing-masing (cap 60)
- Cap total di 100

**race** — sinyal:
- Kata kunci deskripsi: booking, reservation, coupon, discount, limited, quota, concurrent, "real-time", lottery, "flash sale", voucher, promo, stock, inventory, seat → +12 masing-masing (cap 60)
- Scope mencakup web atau API → +20
- Jumlah aset scope > 2 → +20

**pii** — sinyal:
- Kata kunci deskripsi: healthcare, patient, medical, hospital, EHR, health, HIPAA, financial, bank, insurance, KYC, "identity verification", passport, "driver's license", selfie, children, school, GDPR, "personal data", "sensitive data", "regulated" → +15 masing-masing (cap 75)
- Hadiah maks ≥ $1,500 → +25
- Hadiah maks ≥ $3,000 → +40 (menimpa bonus ≥$1,500, jangan ditumpuk)

**wide** — sinyal:
- Jumlah aset scope 5–9 → +30; jumlah aset scope ≥ 10 → +55
- Aset scope mengandung wildcard `*.` → +20
- Tipe target scope mencakup ≥ 3 tipe berbeda → +25

**api** — sinyal:
- Kata kunci deskripsi: API, "developer platform", REST, GraphQL, gRPC, "API-first", microservice, SDK, integration, "API access", "developer API", "API gateway" → +10 masing-masing (cap 60)
- Scope mencakup tipe target API → +25
- Fragmen URL scope: /api/, /graphql, /v1/, /v2/, api.*, /swagger, /openapi → +8 masing-masing (cap 40)

**cspt** — sinyal:
- Kata kunci deskripsi: React, "Next.js", Vue, Angular, SPA, "single-page application", frontend, "progressive web app", "web application", "web platform" → +15 masing-masing (cap 60)
- Scope mencakup web → +20
- Hadiah maks ≥ $500 → +20

### Skor komposit untuk mode `all` / `best` (peak-fit, bukan rata-rata)

Hitung semua 12 skor skill individual. Komposit = skor top-1 × 0.50 + skor top-2 × 0.30 + skor top-3 × 0.20. Ini memberi penghargaan pada program yang unggul bahkan di satu skill Anda, bukan program yang medioker di seluruh dua belas.

---

## Pengumpulan Data: Endpoint Publik Bugcrowd

Bugcrowd memiliki **dua tingkat data publik**, keduanya dapat diakses tanpa autentikasi:

### Tier 1 — Direktori program (JSON API)

**Endpoint:** `https://bugcrowd.com/programs?format=json&page=<N>&limit=50`

Mengembalikan JSON terpaginasi (24-50 program per halaman, ~221 total program publik). Setiap objek program:
```
{
  briefUrl: "/engagements/<slug>",
  industryName: "Finance" | "Technology" | ...,
  productEngagementType: "Bug Bounty",
  accessStatus: "open",
  isPrivate: false,
  rewardSummary: "$100 – $7,500" | "Points – $3,000" | null,
  compensationSummary: "Up to $100,000" (hint — overrides rewardSummary max),
  scopeRank: 1-4,
  serviceLevel: "Platform" | "Priority Triage" | "P1 24/7" | "Self-managed",
  tagline: "One-line program description",
  badgeVariant: "updated" | null
}
```

### Tier 2 — Halaman program individual (curl + node)

**Halaman utama** (`/engagements/<slug>`) mengembalikan SSR HTML (~100-120KB) dengan semua data program tertanam. **Gunakan `curl`, bukan WebFetch** — WebFetch memotong response besar dan hanya menangkap nav bar.

**Langkah A — Ekstrak URL changelog:**
```bash
curl -s "https://bugcrowd.com/engagements/<slug>" -o _tmp/bc-<slug>.html
node -e "
const h = require('fs').readFileSync('_tmp/bc-<slug>.html','utf8');
const m = h.match(/data-api-endpoints=\\\"([^\\\"]+)\\\"/);
if (m) {
  const d = JSON.parse(m[1].replace(/&quot;/g,'\\\"'));
  console.log(d.engagementBriefApi?.getBriefVersionDocument);
  }
  "
  ```
  Ini mengembalikan: `/engagements/<slug>/changelog/<uuid>.json`
  
  **Langkah B — Ambil changelog JSON** (brief terstruktur lengkap):
  ```bash
  curl -s "https://bugcrowd.com/engagements/<slug>/changelog/<uuid>.json" -o _tmp/bc-<slug>-changelog.json
  ```
  
  **Langkah C — Parse changelog JSON:**
  ```javascript
  const d = JSON.parse(fs.readFileSync('_tmp/bc-<slug>-changelog.json','utf8'));
  const brief = d.data.brief;           // { name, tagline, description (HTML) }
  const engagement = d.data.engagement; // { code, scopeRank, state, startsAt, endsAt }
  const scope = d.data.scope;           // [{ target, type, tier, tags }]
  const resources = d.data.resources;   // [{ name, type, size }]
  
  // Top-level fields:
  d.industryName        // "Finance" | "Cloud" | "Computer Software" | ...
  d.rewardAllocation    // "pay_for_success" = paying program
  d.serviceLevel        // "Platform" | "Priority Triage" | "P1 24/7"
  d.vrtVersion          // e.g. "1.18"
  d.badgeVariant        // "updated" | null
  ```
  
  **Field `brief.description`** berisi brief program LENGKAP sebagai HTML termasuk:
  - Gambaran umum dan deskripsi program
  - Tabel hadiah per tingkat severity (dengan jumlah dolar)
  - Target dalam scope yang tercantum dengan URL/domain
  - Target dan jenis kerentanan di luar scope
  - Panduan pengujian, aturan, dan pembatasan
  - Instruksi penyiapan, akun uji, konfigurasi khusus
  - Detail bonus/promosi
  - Masalah dan peringatan yang diketahui
  
  ### Tier 3 — Sub-endpoint JSON (WebFetch atau curl, semua publik)
  
  Ini melengkapi changelog dengan statistik langsung dan pengumuman:
  
  | Endpoint | Mengembalikan | Penggunaan |
  |----------|---------------|------------|
  | `/engagements/<slug>/statistics` | `rewardedVulnerabilities`, `averagePayout`, `validationWithin` | Kepercayaan triager, benchmark pembayaran |
  | `/engagements/<slug>/scope_ranks` | `scopeRank` (1-4) | Pemeriksaan cepat luas scope |
  | `/engagements/<slug>/announcements.json?preview=true` | `announcements[]` dengan title, body, publishedAt | Bonus aktif, perubahan scope, masalah yang diketahui |
  | `/engagements/<slug>/hall_of_fames.json?latest=true` | `heroes[]` — 10 peneliti teratas | Pengukur aktivitas program |
  | `/engagements/<slug>/recently_joined_users.json` | Daftar peneliti terbaru | Indikator tingkat kompetisi |
  
  ### Parsing hadiah
  
  Parse `rewardSummary` dari JSON direktori:
  ```
  "$100 – $7,500"      → min: 100, max: 7500
  "Points – $3,000"    → min: 0 (Points = no cash min), max: 3000
  null                  → min: 0, max: 0 (unpaid/VDP)
  ```
  
  Jika `compensationSummary` ada (mis. "Up to $100,000"), gunakan nilai maks-nya — itu menimpa maks `rewardSummary`.
  
  ### Ekstraksi data dari halaman individual (Tier 2)
  
  Saat mengambil `/engagements/<slug>`, WebFetch akan mengembalikan HTML penuh. Parse JSON `data-props`:
  
  ```javascript
  // Extract description (rich HTML)
  const dataProps = JSON.parse(html.match(/data-props="([^"]*)"/)[1]);
  const desc = dataProps.earlyFetchProps.description; // Full program brief
  
  // Extract header metadata
  const header = dataProps.earlyFetchProps.headerProps;
  // header.name, header.tagline, header.scopeRank, header.engagementTypeDetail.productLabel
  
  // Extract target URLs from description HTML
  // Look for: href patterns, domain names, API endpoints, *.wildcard domains
  // Cheerio/Regex: match URLs, domains, IP ranges in the description HTML
  ```
  
  Ini memberi Anda deskripsi program PENUH untuk skoring — sekaya endpoint detail API YWH.
  
  ---
  
  ## Anggaran WebFetch
  
  | Mode | Maks panggilan WebFetch | Strategi |
  |------|-------------------|----------|
  | `match <codes>` | 35 | Ambil halaman direktori 1-10 (cakupan penuh), lalu detail-fetch top 25 halaman program |
  | `match all` | 50 | Direktori penuh + detail-fetch top 40 untuk skoring kaya |
  | `match best` | 50 | Direktori penuh + detail-fetch top 40 untuk brief per-program |
  | `search <keyword>` | 20 | Ambil semua halaman direktori, filter client-side berdasarkan keyword |
  | `import <slug>` | 5 | 1 halaman utama + hingga 4 sub-endpoint JSON untuk stats/announcements/scope |
  
  - Maks 4 panggilan WebFetch paralel per pesan tool.
  - **Fetch dua fase:** (1) Ambil halaman direktori untuk membangun daftar kandidat, skor first-pass. (2) Detail-fetch top N halaman program individual untuk re-skoring deskripsi penuh.
  - Halaman individual mengembalikan brief penuh di `data-props` — ini setara dengan panggilan API detail YWH.
  
  ---
  
  ## Mode: `match <skill-codes | all | best>`
  
  **Langkah 1 — Ambil direktori program (JSON API)**
  Ambil `https://bugcrowd.com/programs?format=json&page=<N>&limit=50` untuk halaman 1 sampai N (berhenti saat halaman mengembalikan 0 item). Batch dalam grup 4 panggilan paralel. Tulis setiap halaman ke `_tmp/bc-page-<N>.json`.
  
  Parse semua program ke daftar gabungan. Ekstrak: slug, title, industry, tagline, rewardSummary, compensationSummary, scopeRank, serviceLevel.
  
  **Langkah 2 — Parse hadiah**
  Untuk setiap program, ekstrak `minReward` dan `maxReward` dari `rewardSummary`. Jika `compensationSummary` mengandung angka lebih tinggi, gunakan itu sebagai `maxReward`. Min points-only = 0.
  
  **Langkah 3 — Perluas `all` / `best`**
  Jika `all` atau `best` ada di kode skill: perluas ke set lengkap 12 kode. Gunakan skoring komposit peak-fit.
  
  **Langkah 4 — Terapkan gerbang software-only**
  Filter menggunakan aturan Software-Only Gate di atas. Sebagian besar program Bugcrowd adalah software — gerbang terutama menangkap engagement khusus IoT/hardware.
  
  **Langkah 5 — Skor first-pass pada data direktori**
  Skor semua kandidat tersisa menggunakan tagline + industry + rentang hadiah + scopeRank. Ambil top 40 (atau 25 untuk `match <specific codes>`) berdasarkan komposit first-pass.
  
  **Langkah 6 — Detail fetch untuk kandidat teratas**
  WebFetch halaman program individual (`/engagements/<slug>`) untuk kandidat teratas. Batch dalam grup 4 paralel. Untuk setiap halaman, parse blob JSON `data-props` untuk mengekstrak HTML `description` penuh — ini berisi brief program lengkap (scope, target, hadiah, aturan, OOS).
  
  **Langkah 7 — Re-skoring dengan data deskripsi penuh**
  Re-skoring kandidat yang sudah detail-fetch menggunakan teks deskripsi kaya. Ini akan menghasilkan skor yang jauh lebih tinggi dan lebih terdiferensiasi daripada first-pass tagline-only. Peringkat akhir: top 15.
  
  **Langkah 8 — Output**
  
  Untuk `match <specific codes>` — tabel:
  ```
  ## Bugcrowd Match — auth, idor  (X fetched · Y excluded · Z detail-scored)
  
  | # | Program | Score | Max Reward | Scope Rank | Top skills | Key signals | Slug |
  |---|---------|-------|------------|------------|------------|-------------|------|
  | 1 | Rapyd | 87 | $7,500 | 4/4 | auth(92) saml(88) | SAML 2.0 in desc, /v1/merchants-portal API, Fintech APIs | `rapyd` |
  ...
  
  To import: /bugcrowd import <slug>
  ```
  
  Untuk `match all` — tabel dengan skor komposit, 3 skill puncak per program.
  
  Untuk `match best` — brief kaya per-program:
  ```
  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  #1 · Rapyd                                                [rapyd]
  Max reward: $7,500 | Finance | Scope rank: 4/4 (wide) | Platform
  Composite: 87  Peak skills: auth (92) · saml (88) · financial-idor (65)
  
  Why it matches:
  → SAML 2.0 SSO just launched with bonus rewards — auth + saml goldmine
  → Fintech APIs (api.rapyd.net) — 900+ payment methods, wallets, transactions
  → Client Portal (dashboard.rapyd.net) with role/permission hierarchy
  → Scope rank 4/4 — widest surface, sandbox + production testing
  
  What it IS: Fintech-as-a-service platform. Web dashboard + REST API + SAML SSO.
  What it's NOT: No hardware. Pure software + API surface.
  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  ```
  
  **"What it IS / What it's NOT"** wajib di mode `best`.
  
  ---
  
  ## Mode: `search <keyword>`
  
  1. Ambil semua halaman dari `https://bugcrowd.com/programs?format=json&page=<N>&limit=50` (berhenti saat 0 item).
  2. Terapkan gerbang software-only.
  3. Filter sisanya: `tagline` ATAU `title` ATAU `industryName` mengandung keyword (case-insensitive).
  4. Urutkan berdasarkan hadiah maks menurun.
  5. Tampilkan top 15.
  
  Output:
  ```
  ## Bugcrowd Search — "fintech"  (X programs matched after software filter)
  
  | # | Program | Max Reward | Industry | Tagline match | Slug |
  |---|---------|------------|----------|--------------|------|
  | 1 | Acme Bank | $3,000 | Finance | "fintech platform for SME banking..." | acme-bank |
  ...
  
  To import a program: /bugcrowd import <slug>
  Note: Detail pages are login-walled — import requires pasting the program brief manually.
  ```
  
  ---
  
  ## Mode: `import <slug>`
  
  1. **Ambil halaman program utama:** `https://bugcrowd.com/engagements/<slug>` — ini PUBLIK, tanpa auth.
  
  2. **Parse blob JSON `data-props`** dari HTML. Brief program penuh tertanam di halaman. Ekstrak:
  
  | field import-program | Sumber di data-props |
  |---------------------|---------------------|
  | `program_name` | `earlyFetchProps.headerProps.name` |
  | `slug` | `earlyFetchProps.code` |
  | `platform` | `"Bugcrowd"` |
  | `program_url` | `"https://bugcrowd.com/engagements/<slug>"` |
  | `description` | `earlyFetchProps.description` (strip tag HTML untuk plain text) |
  | `in_scope_web` | Dari HTML `description` — domain berlabel "Website", "Web", URL dengan wildcard `*.`, URL `https://` |
  | `in_scope_api` | Dari HTML `description` — domain berlabel "API", endpoint seperti `/api/`, `/v1/`, `/graphql` |
  | `in_scope_mobile_android` | Dari HTML `description` — referensi "Android", "Google Play" |
  | `in_scope_mobile_ios` | Dari HTML `description` — referensi "iOS", "App Store", "TestFlight" |
  | `in_scope_other` | Repo source code, executable, target non-web/API/mobile lainnya |
  | `out_of_scope` | Ekstrak bagian OOS dari `description` — daftar bullet di bawah heading "Out-of-scope" |
  | `rewards` | Parse tabel/sebutan hadiah dari HTML `description` |
  | `restrictions` | Ekstrak kalimat dengan "do not", "forbidden", "prohibited" dari `description` |
  | `rewardAllocation` | `earlyFetchProps.headerProps.rewardAllocation` ("pay_for_success" = paying) |
  | `scopeRank` | `earlyFetchProps.headerProps.scopeRank` (1-4) |
  | `startsAt` | `earlyFetchProps.headerProps.startsAt` |
  | `logoUrl` | `earlyFetchProps.headerProps.logoUrl` |
  
  3. **Bonus: ambil sub-endpoint JSON** untuk data import yang lebih kaya:
  - `GET /engagements/<slug>/statistics` → `rewardedVulnerabilities`, `averagePayout`, `validationWithin`
  - `GET /engagements/<slug>/scope_ranks` → `scopeRank`
  - `GET /engagements/<slug>/announcements.json?preview=true` → pengumuman terbaru (bonus, perubahan scope, promosi)
  
  4. **Jika halaman mengembalikan login wall** (jarang, hanya untuk program privat/invite-only):
  - Catat input-required (`notify.mjs -Type input`) untuk meminta brief yang ditempel
  - JANGAN lanjutkan dengan scope kosong
  
  5. Setelah field diekstrak, **lanjutkan dengan semua langkah dari `/import-program`** — klasifikasi hadiah Step 0 hingga ringkasan Step 5.
  
  6. Setelah scaffold selesai:
  ```powershell
  node "$CLAUDE_PROJECT_DIR/.claude/tools/local/notify.mjs" \
  -Type notification -Target "<slug>" \
  -Message "Imported Bugcrowd program: <title> | Max: $<maxReward> | Scope rank: <scopeRank>/4 | <targetCount> targets"
  ```
  
  ---
  
  ## Penanganan Error
  
  - **JSON directory API mengembalikan halaman kosong:** Hentikan paginasi — Anda sudah mencapai akhir.
  - **JSON directory API mengembalikan error/5xx:** Retry sekali. Jika masih gagal, coba tanpa parameter `limit`. Jika semua gagal, laporkan dan sarankan mencoba lagi.
  - **Halaman program individual mengembalikan konten kosong/sparse:** Halaman mungkin JS-rendered. JSON `data-props` tertanam di sumber HTML — WebFetch seharusnya menangkapnya. Jika atribut `data-props` hilang, coba tambahkan suffix `?format=json` atau fallback ke sub-endpoint JSON.
  - **Halaman individual mengembalikan 404:** Slug mungkin salah. Coba `/engagements/<slug>` dulu, lalu `/<slug>` sebagai fallback.
  - **Halaman individual mengembalikan login wall** (jarang, program privat/invite-only): Tandai sebagai `[PRIVATE]`, lewati detail scoring. Ini tidak akan muncul di direktori publik.
  - **Semua hasil dikecualikan oleh gerbang software:** Laporkan jumlah yang dikecualikan, sarankan `search` dengan keyword berbeda.
  - **Nol kecocokan setelah skoring:** Perluas — gabungkan lebih sedikit kode skill atau gunakan `all`.
  - **Rate limited:** Beri jarak panggilan 1-2 detik. Endpoint JSON ringan dan kecil kemungkinan rate-limit.
  
  ## Catatan Khusus Bugcrowd
  
  - **Halaman program individual PUBLIK.** `/engagements/<slug>` mengembalikan 200 OK dengan brief lengkap tertanam di `data-props`. Ini setara dengan API detail YWH — gunakan untuk skoring kaya dan import.
  - **Sub-endpoint JSON publik.** `/statistics`, `/scope_ranks`, `/announcements.json?preview=true`, `/hall_of_fames.json?latest=true` semuanya berfungsi tanpa auth.
  - **Keselarasan VRT:** Bugcrowd menggunakan Bugcrowd VRT untuk klasifikasi kerentanan. VRT yang di-cache di `.claude/references/bugcrowd-vrt-flat.md` adalah otoritatif untuk pemetaan severity.
  - **Struktur hadiah:** Program menerbitkan hadiah sebagai rentang (mis., "P1: $500–$1,500"). JSON direktori memberi rentang ringkasan; deskripsi halaman individual memiliki tabel per-severity penuh.
  - **Managed vs. self-service:** Sebagian besar program publik adalah service level "Platform". Program "Priority Triage" dan "P1 24/7" bernilai lebih tinggi.
  - **Program invite-only:** Program privat tidak akan muncul di direktori publik dan halamannya mengembalikan login wall. Gunakan `/import-program` dengan brief yang ditempel untuk ini.
  - **Scope rank:** 1 = paling sempit, 4 = paling luas. Lebih tinggi = lebih banyak target, lebih banyak endpoint untuk diuji.
