---
description: Riset program publik HackerOne — cocok dengan skill, difilter hanya software/web/API, dengan skoring detail-fetch. Kode skill: auth · idor · financial-idor · priv-esc · state · oauth · saml · race · pii · wide · api · cspt — atau gunakan "all" untuk sweep spesialisasi penuh.
argument-hint: "match <skill-code(s) | all | best> | search <keyword> | import <handle> | (no args = skill code reference)"
---

# Peneliti Program HackerOne

Semua data diambil dari endpoint publik HackerOne. Tidak diperlukan autentikasi untuk:
- **Halaman policy program** (`hackerone.com/<handle>`) — dirender SSR, sepenuhnya publik, berisi tabel scope, rentang hadiah, aturan policy
- **Halaman direktori** (`hackerone.com/directory/programs`) — hibrida SSR + JS, data program parsial di HTML awal
- **Pencarian opportunities** (`hackerone.com/programs/search?query=...`) — halaman hasil pencarian SSR

⚠ **Catatan H1 vs. YWH/Bugcrowd:** HackerOne TIDAK memiliki REST API publik tanpa autentikasi untuk penemuan program. Halaman direktori sangat dirender JS — WebFetch akan menangkap shell SSR awal tetapi mungkin melewatkan program yang dirender sisi klien. **Halaman policy program individual SEPENUHNYA publik dan dirender SSR** — ini adalah sumber data utama untuk skoring detail publik dan import. **Untuk data program/scope terstruktur dan pengiriman terprogram, token Hacker API terautentikasi sekarang dikonfigurasi — lihat di bawah.**

---

## Hacker API Terautentikasi — `api.hackerone.com` (token dikonfigurasi 2026-06-21)

Token **Hacker API** HackerOne dikonfigurasi — membuka data program/scope terstruktur (finding targets) dan pengiriman laporan terprogram, melampaui scraping publik di atas.

**Kredensial** — env var, simpan di `.claude/local/env.sh` (atau environment shell):
```
HACKERONE_API_TOKEN=O6FAzx/O8BApcUNoWgJFfdZi7VJPzwZSpjtEJN4cxfE=
HACKERONE_API_USERNAME=          # ⚠ API token identifier (H1 → Settings → API Tokens). REQUIRED — set before use.
```
Auth adalah HTTP Basic (`username:token`). **Token saja TIDAK akan mengautentikasi — `HACKERONE_API_USERNAME` (identifier token) harus di-set dulu.** Verifikasi dengan `/v1/hackers/me`.

### Finding targets (scope terstruktur — tanpa scraping)
```bash
A=(-u "$HACKERONE_API_USERNAME:$HACKERONE_API_TOKEN" -H "Accept: application/json")
curl -s "${A[@]}" "https://api.hackerone.com/v1/hackers/me"                                   # verify token + handle
curl -s "${A[@]}" "https://api.hackerone.com/v1/hackers/programs?page%5Bsize%5D=100"          # accessible programs
curl -s "${A[@]}" "https://api.hackerone.com/v1/hackers/programs/<handle>"                    # program detail
curl -s "${A[@]}" "https://api.hackerone.com/v1/hackers/programs/<handle>/structured_scopes"  # machine-readable scope
```
`structured_scopes[].attributes` → `asset_identifier`, `asset_type`, `eligible_for_submission`, `eligible_for_bounty`, `max_severity` — filter permukaan software berdasarkan ini (mirip filter scraping publik, tetapi persis).

### Mengirim laporan
Jalankan **validator → reviewer → triager** dulu (per CLAUDE.md) — panggilan API hanya langkah submit akhir:
```bash
curl -s -X POST "${A[@]}" -H "Content-Type: application/json" \
"https://api.hackerone.com/v1/hackers/reports" \
-d '{"data":{"type":"report","attributes":{
"team_handle":"<handle>","title":"<title>",
"vulnerability_information":"<markdown PoC + repro steps>",
"impact":"<impact statement>","severity_rating":"none|low|medium|high|critical"}}}'
```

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
/hackerone                              → show this reference
/hackerone match auth idor              → programs strong for auth + idor
/hackerone match all                    → full specialization sweep, table output
/hackerone match best                   → full sweep, detailed per-program briefs
/hackerone search fintech               → keyword search
/hackerone import security              → scaffold workspace from H1 policy page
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
1. Deskripsi program + teks policy (dari halaman program publik)
2. Aset scope + tipe scope (dari tabel scope halaman policy)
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

## Pengumpulan Data: Sumber Publik HackerOne

HackerOne memiliki **dua tingkat data publik**, keduanya dapat diakses tanpa autentikasi:

### Tier 1 — Listing direktori (WebFetch, shell SSR)

**URL:** `https://hackerone.com/directory/programs`

Direktori HackerOne adalah aplikasi React yang dirender JS. WebFetch akan menangkap **shell SSR awal** yang berisi:
- Beberapa kartu program yang dirender sisi server (~20-30 program pertama)
- Tag meta dan data terstruktur
- Halaman mungkin menyertakan tag `<script>` dengan state Redux awal atau cache Apollo yang berisi data program

**Yang biasanya Anda dapatkan dari halaman direktori:**
```
Program name, handle, tagline, bounty indicator (paid/thanks), 
industry category, number of reports resolved (activity signal)
```

⚠ **Batasan**: Tidak semua ~500+ program H1 publik akan muncul di shell SSR. Program yang dirender sisi klien (setelah halaman 2-3, atau kartu lazy-loaded) akan terlewat. Ini batasan H1 yang diketahui — kompensasi dengan:
- Menggunakan endpoint pencarian yang lebih luas untuk penemuan kata kunci
- Memanfaatkan halaman program individual untuk detail (ini sepenuhnya SSR)
- Menerima bahwa cakupan direktori H1 akan ~30-60% dari set program publik penuh per pemanggilan

### Tier 2 — Halaman policy program individual (WebFetch, sepenuhnya SSR)

**URL:** `https://hackerone.com/<handle>`

Halaman ini SEPENUHNYA dirender server dan berisi policy program lengkap:
- **Tabel scope**: domain/aset, eligibility, tipe aset, instruksi — dirender sebagai tabel HTML
- **Rentang hadiah**: "Critical: $X,000 – $X,000" dll. — di teks policy
- **Deskripsi program**: gambaran umum detail tentang apa yang dilakukan perusahaan/produk
- **Aturan / OOS**: kerentanan out-of-scope, pembatasan pengujian
- **Response targets**: waktu SLA untuk triage, bounty, disclosure
- **Statistik program**: laporan diselesaikan, reputasi, efisiensi respons (kadang di halaman)

**Mengekstrak scope dari halaman policy:**
Cari tabel HTML dengan kolom seperti: `Asset | Type | Eligibility | Instructions`. Parse kolom `Asset` untuk domain, URL, wildcard, identifier aplikasi mobile, repo source code.

**Mengekstrak hadiah dari halaman policy:**
Cari pola teks:
```
Critical (9.0 - 10.0)    $3,000 – $5,000
High (7.0 - 8.9)         $1,000 – $2,500
Medium (4.0 - 6.9)       $300 – $750
Low (0.1 - 3.9)          $50 – $150
```

Jika tidak ada tabel hadiah ditemukan, cari frasa seperti "we offer bounties", "rewards range from", "up to $X" di teks policy.

### Penemuan program lewat pencarian

**URL:** `https://hackerone.com/programs/search?query=<keyword>`

Mengembalikan halaman SSR dengan program yang cocok. Gunakan ini sebagai fallback saat direktori tidak menangkap cukup program atau untuk pencarian spesifik kata kunci.

---

## Anggaran WebFetch

| Mode | Maks panggilan WebFetch | Strategi |
|------|-------------------|----------|
| `match <codes>` | 30 | Ambil halaman direktori → skor first-pass → detail-fetch top 25 halaman policy program |
| `match all` | 45 | Ambil halaman direktori → skor → detail-fetch top 40 halaman policy |
| `match best` | 45 | Direktori penuh + detail-fetch top 40 untuk brief per-program |
| `search <keyword>` | 20 | Ambil halaman hasil pencarian → detail-fetch top 15 kecocokan |
| `import <handle>` | 3 | 1 halaman policy + hingga 2 fetch lanjutan untuk sub-halaman scope |

- Maks 4 panggilan WebFetch paralel per pesan tool.
- **Fetch dua fase:** (1) Halaman direktori/pencarian untuk membangun daftar kandidat. (2) Detail-fetch top N halaman policy program individual untuk re-skoring deskripsi penuh.
- Halaman policy individual di `hackerone.com/<handle>` adalah padanan H1 dari detail API YWH dan data-props Bugcrowd — berisi brief program PENUH.

---

## Mode: `match <skill-codes | all | best>`

**Langkah 1 — Ambil listing direktori**
Ambil `https://hackerone.com/directory/programs` via WebFetch. Ini mendapatkan shell SSR awal dengan kartu program. Jika halaman memiliki tautan paginasi atau parameter "load more", coba ambil halaman 2+ juga.

Parse semua program yang terlihat:
- **Handle**: dari tautan `<a href="/<handle>">` di kartu program
- **Name**: teks judul kartu
- **Tagline**: deskripsi satu baris dari kartu
- **Bounty indicator**: badge "Bounties" vs "Thanks" / "Swag" vs tidak ada (VDP)
- **Industry**: tag kategori jika ada

Juga coba ekstrak tag `<script>` apa pun yang berisi JSON state awal — cari `window.__INITIAL_STATE__`, `window.__APOLLO_STATE__`, atau tag `<script>` inline dengan data program JSON.

**Langkah 2 — Perluas `all` / `best`**
Jika `all` atau `best` ada di kode skill: perluas ke set lengkap 12 kode. Gunakan skoring komposit peak-fit.

**Langkah 3 — Terapkan gerbang software-only**
Filter menggunakan aturan Software-Only Gate di atas. Sebagian besar program H1 adalah software — gerbang terutama menangkap engagement khusus IoT/hardware.

**Langkah 4 — Skor first-pass pada data direktori**
Skor semua kandidat tersisa menggunakan name + tagline + bounty indicator. Ambil top 40 (atau 25 untuk `match <specific codes>`) berdasarkan komposit first-pass.

**Langkah 5 — Detail fetch untuk kandidat teratas**
WebFetch halaman policy program individual (`https://hackerone.com/<handle>`) untuk kandidat teratas. Batch dalam grup 4 paralel. Parse halaman policy PENUH untuk tabel scope, rentang hadiah, deskripsi program, aturan, dan OOS.

**Cuplikan parse scope (node):**
```javascript
// After writing page to _tmp/h1-<handle>.html:
const fs = require('fs');
const html = fs.readFileSync('_tmp/h1-<handle>.html', 'utf8');

// Extract scope table rows — look for <table> elements with asset/type columns
// Common patterns: "Asset", "Type", "Eligibility", "Instructions" headers
// Scope assets are usually <a> or <code> elements in the first column
const scopeMatches = html.match(/<table[^>]*>[\s\S]*?<\/table>/gi) || [];
const scopeAssets = [];
scopeMatches.forEach(table => {
  if (/Asset|Scope|Target|Domain/i.test(table)) {
    const rows = table.match(/<tr[^>]*>[\s\S]*?<\/tr>/gi) || [];
    rows.forEach(row => {
      const cells = row.match(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi) || [];
      if (cells.length >= 2) {
        const asset = cells[0].replace(/<[^>]+>/g, '').trim();
        const type = cells[1].replace(/<[^>]+>/g, '').trim();
        if (asset && !/Asset|Scope|Target|Domain/i.test(asset)) {
          scopeAssets.push({ asset, type });
        }
      }
    });
  }
});

// Extract reward ranges
const rewardMatch = html.match(/Critical[\s\S]*?\$\s*([\d,]+)[\s\S]*?\$\s*([\d,]+)/i) ||
html.match(/\$\s*([\d,]+)\s*[-–]\s*\$\s*([\d,]+)/g);

// Extract description — look for the program overview section
const descMatch = html.match(/<meta\s+name="description"\s+content="([^"]+)"/i);
const description = descMatch ? descMatch[1] : '';

// Output
console.log(JSON.stringify({
  handle: '<handle>',
  description,
  scopeAssets,
  rewardText: rewardMatch ? rewardMatch[0] : 'not found',
  scopeCount: scopeAssets.length
}, null, 2));
```

**Langkah 6 — Re-skoring dengan data policy penuh**
Re-skoring kandidat yang detail-fetch menggunakan konten halaman policy yang kaya. Ini akan menghasilkan skor lebih tinggi dan lebih terdiferensiasi daripada first pass direktori-saja. Peringkat akhir: top 15.

**Langkah 7 — Output**

Untuk `match <specific codes>` — tabel:
```
## HackerOne Match — auth, idor  (X found in directory · Y excluded · Z detail-scored)

| # | Program | Score | Max Reward | Scope | Top skills | Key signals | Handle |
|---|---------|-------|------------|-------|------------|-------------|--------|
| 1 | Acme Platform | 91 | $5,000 | 6 web + 2 api | auth(94) idor(87) | /api/auth scope, OAuth2 + MFA in desc, /v2/users/{id} path | acme-platform |
...

To import: /hackerone import <handle>
```

**Kolom key signals**: daftar 2–3 sinyal paling konkret yang ditemukan (URL scope spesifik, kata kunci persis, nilai hadiah). Bukan generik.

Untuk `match all` — tabel dengan skor komposit, 3 skill puncak per program.

Untuk `match best` — brief kaya per-program:
```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
#1 · Acme Payments Platform                              [acme-payments]
Max reward: $5,000 (Critical) | 6 web + 2 API assets | Managed by H1
Composite: 89  Peak skills: financial-idor (94) · auth (88) · idor (72)

Why it matches:
→ api.acme.com/v2/accounts/{id} and /v2/payments/{id} in scope table — classic IDOR surface
→ OAuth2 + 2FA described in policy — auth lifecycle present
→ Multi-tenant SaaS with org-level billing objects — priv-esc angle
→ Reward table: Critical $5,000 / High $2,500 / Medium $500

What it IS: B2B payment SaaS with API-first architecture. Web dashboard + REST API.
What it's NOT: No hardware. No IoT. Pure software platform.
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

#2 · ...
```

**"What it IS / What it's NOT"** wajib di mode `best`.

---

## Mode: `search <keyword>`

1. Ambil `https://hackerone.com/programs/search?query=<url-encoded-keyword>` via WebFetch.
2. Terapkan gerbang software-only.
3. Parse kartu program yang cocok dari halaman hasil pencarian.
4. Jika halaman pencarian mengembalikan terlalu sedikit hasil, coba juga halaman direktori dan filter client-side berdasarkan keyword.
5. Urutkan berdasarkan bounty indicator (paying > thanks > VDP) lalu alfabetis.
6. Tampilkan top 15.

Output:
```
## HackerOne Search — "fintech"  (X programs matched after software filter)

| # | Program | Max Reward | Scope | Match context | Handle |
|---|---------|------------|-------|--------------|--------|
| 1 | Acme Bank | $3,000 | 4 web | "fintech platform for SME banking..." | acme-bank |
...

To import: /hackerone import <handle>
```

---

## Mode: `import <handle>`

1. **Ambil halaman policy program:** `https://hackerone.com/<handle>` — ini PUBLIK, sepenuhnya dirender SSR, tanpa auth.

2. **Parse HTML halaman policy.** Ekstrak:

| field import-program | Sumber di halaman policy |
|---------------------|----------------------|
| `program_name` | `<title>` halaman (strip suffix "| HackerOne") atau `<h1>` nama program |
| `slug` | `<handle>` itu sendiri (huruf kecil, strip karakter khusus jika perlu) |
| `platform` | `"HackerOne"` |
| `program_url` | `"https://hackerone.com/<handle>"` |
| `description` | 2–3 paragraf pertama konten halaman policy (bagian gambaran umum program) |
| `in_scope_web` | Baris tabel scope di mana kolom Type mengandung "Web", "Website", "URL", "Domain" → nilai kolom Asset |
| `in_scope_api` | Baris tabel scope di mana kolom Type mengandung "API", "REST", "GraphQL" atau Asset mengandung `/api/`, `/v1/`, `/v2/`, `api.*` → nilai kolom Asset |
| `in_scope_mobile_android` | Baris tabel scope di mana Type adalah "Android" atau "Google Play" → nilai kolom Asset |
| `in_scope_mobile_ios` | Baris tabel scope di mana Type adalah "iOS" atau "App Store" atau "TestFlight" → nilai kolom Asset |
| `in_scope_other` | Repo source code, executable, smart contract, hardware — apa pun yang bukan web/API/mobile |
| `out_of_scope` | Bagian "Out of Scope" di halaman policy — domain, tipe vuln, dan pengecualian eksplisit apa pun |
| `rewards` | Tabel hadiah — rentang severity-ke-bounty (lihat H1 Reward Parsing di bawah) |
| `restrictions` | Bagian aturan pengujian — "do not", "forbidden", "prohibited", "not allowed", "must not" |
| `response_sla` | Jika diterbitkan: waktu triage, waktu bounty, waktu disclosure |
| `qualifying_vulns` | Biasanya tidak tercantum terpisah di H1 — infer dari tipe vuln "In Scope" di policy |
| `non_qualifying_vulns` | Daftar tipe kerentanan "Out of Scope" dari halaman policy |
| `avg_reward` | Jika halaman menampilkan "average bounty" atau "bounty statistics" — parse. Jika tidak, estimasi dari titik tengah tabel hadiah. |

### H1 Reward Parsing

Program H1 biasanya menerbitkan hadiah dalam format ini:
```
Critical (9.0 – 10.0)    $3,000 – $5,000
High (7.0 – 8.9)         $1,000 – $2,500
Medium (4.0 – 6.9)       $300 – $750
Low (0.1 – 3.9)          $50 – $150
```

Parse setiap tier severity sebagai rentang. Beberapa program menggunakan label severity kustom atau tier lebih sedikit. Beberapa program mengatakan "Bounties" tanpa menerbitkan rentang eksplisit — klasifikasikan ini sebagai **Tier B (firm eligible)** per aturan klasifikasi hadiah import-program.

Jika program hanya mengatakan "Thanks" atau "We thank researchers" tanpa menyebut uang → **VDP (Tier D)**.

### Managed vs. Self-Managed

H1 membedakan:
- **Managed**: HackerOne melakukan triage pengiriman (norma — "Response Efficiency: Excellent", "Triage Time: X days")
- **Self-Managed**: Perusahaan melakukan triage langsung (sering dicatat di halaman policy)

Catat ini di `special_notes` — program managed memiliki triage lebih konsisten tetapi fleksibilitas lebih sedikit pada severity.

3. **Jika halaman adalah program invite-only / privat:**
- Halaman akan mengembalikan pesan akses terbatas atau redirect ke login
- Catat input-required (`notify.mjs -Type input`) untuk meminta brief yang ditempel
- JANGAN lanjutkan dengan scope kosong

4. Setelah field diekstrak, **lanjutkan dengan semua langkah dari `/import-program`** — klasifikasi hadiah Step 0 hingga ringkasan Step 5 — menggunakan data yang diekstrak sebagai input program yang di-parse.

5. Setelah scaffold selesai:
```powershell
node "$CLAUDE_PROJECT_DIR/.claude/tools/local/notify.mjs" \
-Type notification -Target "<handle>" \
-Message "Imported HackerOne program: <name> | Max: $<maxReward> | <scopeCount> assets | Managed: <yes/no> | /hackerone import"
```

---

## Penanganan Error

- **Halaman direktori mengembalikan kosong/sparse:** direktori H1 yang dirender JS adalah batasan yang diketahui. Jika shell SSR memiliki <5 program, lengkapi dengan: (a) coba `https://hackerone.com/programs/search?query=` dengan prefix umum seperti "api", "web", "platform", (b) cari handle individual dari memori sebelumnya. Tandai di output: "⚠ H1 directory JS-limited — X programs found. Broader discovery requires search mode or known handles."
- **Halaman policy individual mengembalikan 404:** Handle mungkin salah. Sarankan memeriksa `https://hackerone.com/<handle>` langsung.
- **Halaman policy mengembalikan login/gerbang privat:** Tandai sebagai `[PRIVATE]`, lewati. Program privat tidak akan muncul di direktori publik.
- **Semua hasil dikecualikan oleh gerbang software:** Laporkan jumlah yang dikecualikan, sarankan `search` dengan keyword berbeda.
- **Nol kecocokan setelah skoring:** Perluas — gabungkan lebih sedikit kode skill atau gunakan `all`.
- **Rate limited:** Beri jarak panggilan WebFetch 1-2 detik. Halaman policy H1 adalah HTML statis dan ringan.

## Catatan Khusus HackerOne

- **Tidak ada REST API publik.** Berbeda dari YWH (api.yeswehack.com) dan Bugcrowd (JSON direktori), H1 tidak memiliki API program publik. Halaman policy individual di `hackerone.com/<handle>` adalah sumber data kanonis — sepenuhnya dirender SSR dan berisi semuanya.
- **Handle bukan slug.** H1 menggunakan "handle" (mis. `security` untuk program HackerOne sendiri, `nodejs` untuk Node.js). Handle adalah segmen path URL setelah `hackerone.com/`.
- **Direktori berat JS.** Direktori di `/directory/programs` memuat sebagian besar konten sisi klien via GraphQL. Perkirakan hanya ~30-60% cakupan set program publik penuh per pemanggilan. Lengkapi dengan pencarian dan daftar handle yang diketahui.
- **Halaman policy adalah emas.** Halaman `hackerone.com/<handle>` sepenuhnya SSR dengan tabel scope, rentang hadiah, aturan, dan OOS semua di HTML. Ini setara dengan detail API YWH dan data-props Bugcrowd — gunakan untuk skoring dan import.
- **Label severity.** H1 menggunakan Critical/High/Medium/Low (sama seperti YWH). Pemetaannya berbasis CVSS: Critical 9.0-10.0, High 7.0-8.9, Medium 4.0-6.9, Low 0.1-3.9.
- **Managed triage.** Sebagian besar program H1 adalah managed — staf H1 melakukan triage, yang berarti penilaian severity lebih konsisten tetapi kepatuhan lebih ketat pada pemetaan CVSS.
- **Reputasi + sinyal.** H1 melacak reputasi peneliti dan sinyal (rasio accepted:rejected). Program dengan ambang reputasi tinggi (mis. "100+ rep to join") lebih kompetitif tetapi sering membayar lebih tinggi.
- **Program invite-only.** Beberapa program H1 adalah invite-only dan tidak akan muncul di direktori. Halaman policy-nya mengembalikan akses terbatas. Gunakan `/import-program` dengan brief yang ditempel untuk ini.
