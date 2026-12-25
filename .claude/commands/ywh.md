---
description: Riset program publik YesWeHack — cocok dengan skill, difilter hanya software/web/API, dengan skoring detail-fetch. Kode skill: auth · idor · financial-idor · priv-esc · state · oauth · saml · race · pii · wide · api · cspt — atau gunakan "all" untuk sweep spesialisasi penuh.
argument-hint: "match <skill-code(s) | all | best> | search <keyword> | import <slug> | (no args = skill code reference)"
---

# Peneliti Program YesWeHack

Semua data diambil langsung dari `api.yeswehack.com` (publik, tanpa autentikasi).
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
/ywh                              → show this reference
/ywh match auth idor              → programs strong for auth + idor
/ywh match all                    → full specialization sweep, table output
/ywh match best                   → full sweep, detailed per-program briefs
/ywh search fintech               → keyword search
/ywh import acme-corp             → scaffold workspace from YWH API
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
1. Deskripsi program (level-list, tersedia tanpa detail fetch)
2. Aset scope + tipe scope (level-list jika tersedia, level-detail lebih disukai)
3. Reward chart (hadiah lebih tinggi di vertikal relevan = sinyal lebih kuat untuk `pii`)

**auth** — sinyal (cap di 100):
- Kata kunci deskripsi: login, authentication, SSO, MFA, 2FA, OTP, "password reset", OAuth, SAML, session, JWT, token, "account management", "user management", "access control", identity, "sign in", "sign up" → +8 masing-masing (cap 56)
- Fragmen path scope: /auth, /login, /oauth, /sso, /account, /session, /token, /forgot, /reset, /verify, /2fa, /mfa, /password → +6 masing-masing (cap 42)
- Bonus: tipe scope mencakup `web` atau `api` → +10

**idor** — sinyal:
- Kata kunci deskripsi: profile, organization, team, resource, collaboration, workspace, project, document, "user data", "account data", "object", entity, record, member, tenant, "shared data" → +7 masing-masing (cap 49)
- Fragmen path scope: /api/, /v1/, /v2/, /profile, /account, /org, /team, /user, /member, /project, /document, /resource → +7 masing-masing (cap 49)
- Tipe scope mencakup `api` → +15; mencakup `web` → +10

**financial-idor** — sinyal:
- Kata kunci deskripsi: payment, invoice, billing, subscription, financial, transaction, order, payout, revenue, fintech, bank, wallet, money, commerce, checkout, "payment gateway", ledger → +10 masing-masing (cap 70)
- Fragmen path scope: /payment, /invoice, /billing, /order, /transaction, /payout, /wallet, /checkout, /refund, /transfer, /balance → +10 masing-masing (cap 50)
- Cap total di 100

**priv-esc** — sinyal:
- Kata kunci deskripsi: admin, role, permission, privilege, organization, enterprise, workspace, tenant, "access level", "user management", "team management", "multi-tenant", "role-based", RBAC → +10 masing-masing (cap 60)
- Fragmen path scope: /admin, /manage, /role, /permission, /settings/users, /settings/team, /internal, /superadmin → +10 masing-masing (cap 50)
- Cap total di 100

**state** — sinyal:
- Kata kunci deskripsi: workflow, "multi-step", reservation, booking, checkout, approval, request, process, lifecycle, "order management", pipeline, wizard, flow → +12 masing-masing (cap 60)
- Tipe scope mencakup `web` DAN `api` → +20
- Jumlah scope > 3 → +20

**oauth** — sinyal:
- Kata kunci deskripsi: OAuth, OIDC, "OpenID", "social login", "third-party login", "Google login", "GitHub login", "Microsoft login", "sign in with", SSO, "identity provider", federation → +15 masing-masing (cap 75)
- Fragmen path scope: /oauth, /auth/google, /auth/github, /auth/microsoft, /.well-known/openid-configuration, /connect, /authorize, /callback → +10 masing-masing (cap 50)
- Cap total di 100

**saml** — sinyal:
- Kata kunci deskripsi: SAML, "enterprise SSO", LDAP, "Active Directory", "identity provider", "service provider", "SP-initiated", IdP, federation, "single sign-on" → +20 masing-masing (cap 80)
- Fragmen path scope: /saml, /sso, /acs, /metadata, /adfs, /idp → +15 masing-masing (cap 60)
- Cap total di 100

**race** — sinyal:
- Kata kunci deskripsi: booking, reservation, coupon, discount, limited, quota, concurrent, "real-time", lottery, "flash sale", voucher, promo, stock, inventory, seat → +12 masing-masing (cap 60)
- Tipe scope mencakup `web` atau `api` → +20
- Jumlah scope > 2 → +20

**pii** — sinyal:
- Kata kunci deskripsi: healthcare, patient, medical, hospital, EHR, health, HIPAA, financial, bank, insurance, KYC, "identity verification", passport, "driver's license", selfie, children, school, GDPR, "personal data", "sensitive data", "regulated" → +15 masing-masing (cap 75)
- Hadiah maks ≥ €1,500 → +25
- Hadiah maks ≥ €3,000 → +40 (menimpa bonus ≥€1,500, jangan ditumpuk)

**wide** — sinyal:
- Jumlah scope 5–9 → +30; jumlah scope ≥ 10 → +55
- Aset scope mengandung wildcard `*.` → +20
- Tipe scope mencakup ≥ 3 tipe berbeda → +25

**api** — sinyal:
- Kata kunci deskripsi: API, "developer platform", REST, GraphQL, gRPC, "API-first", microservice, SDK, integration, "API access", "developer API", "API gateway" → +10 masing-masing (cap 60)
- Tipe scope mencakup `api` → +25
- Fragmen path scope: /api/, /graphql, /v1/, /v2/, api.*, /swagger, /openapi → +8 masing-masing (cap 40)

**cspt** — sinyal:
- Kata kunci deskripsi: React, "Next.js", Vue, Angular, SPA, "single-page application", frontend, "progressive web app", "web application", "web platform" → +15 masing-masing (cap 60)
- Tipe scope mencakup `web` → +20
- Hadiah maks ≥ €500 → +20

### Skor komposit untuk mode `all` / `best` (peak-fit, bukan rata-rata)

Hitung semua 12 skor skill individual. Komposit = skor top-1 × 0.50 + skor top-2 × 0.30 + skor top-3 × 0.20. Ini memberi penghargaan pada program yang unggul bahkan di satu skill Anda, bukan program yang medioker di seluruh dua belas.

---

## Aturan Interaksi API

- Base URL: `https://api.yeswehack.com`
- List: `GET /programs?page=<N>&pagination=50`
- Detail: `GET /programs/<slug>`
- Tulis halaman ke `_tmp/ywh-page-<N>.json`, detail ke `_tmp/ywh-detail-<slug>.json`
- **Jangan pernah pipe ke jq.** Selalu `node -e` dengan `require()` setelah menulis ke disk.
- **Anggaran WebFetch per pemanggilan**: 30 panggilan untuk `match`/`best`; 20 untuk `search`; 5 untuk `import`.
- Maks 4 panggilan WebFetch paralel per pesan tool.

### Cuplikan parse list
```bash
mkdir -p _tmp
node -e "
const fs = require('fs');
const d = JSON.parse(fs.readFileSync('_tmp/ywh-page-1.json','utf8'));
const items = d.items || [];
items.forEach(p => {
const rc = p.reward_chart || {};
const rewards = Object.values(rc).filter(v => typeof v === 'number');
const maxReward = rewards.length ? Math.max(...rewards) : 0;
const scope = p.scope || [];
console.log(JSON.stringify({
slug: p.slug,
title: p.title,
desc: (p.description||'').replace(/<[^>]+>/g,'').slice(0,400),
maxReward,
rewardChart: rc,
scopeCount: scope.length,
scopeTypes: [...new Set(scope.map(s => s.type||''))],
scopeAssets: scope.map(s => (s.asset||s.scope||'')).join(' ')
}));
});
"
```

### Cuplikan parse detail
```bash
node -e "
const fs = require('fs');
const d = JSON.parse(fs.readFileSync('_tmp/ywh-detail-SLUG.json','utf8'));
const p = d.program || d;
const scope = p.scope || [];
console.log(JSON.stringify({
slug: p.slug,
title: p.title,
desc: (p.description||'').replace(/<[^>]+>/g,'').slice(0,600),
outOfScope: (p.out_of_scope||[]).map(s=>s.asset||s.scope||'').join(', '),
rules: (p.guidelines||p.rules||'').replace(/<[^>]+>/g,'').slice(0,400),
rewardChart: p.reward_chart || {},
scopeCount: scope.length,
scopeTypes: [...new Set(scope.map(s=>s.type||''))],
scopeAssets: scope.map(s=>s.asset||s.scope||''),
qualifyingVulns: (p.qualifying_vulnerability_types||[]).map(v=>v.name||v),
nonQualifyingVulns: (p.non_qualifying_vulnerability_types||[]).map(v=>v.name||v)
}));
"
```

---

## Mode: `match <skill-codes | all | best>`

**Langkah 1 — Ambil data list**
Ambil halaman 1–4 dari `/programs?page=<N>&pagination=50`. Tulis masing-masing ke `_tmp/ywh-page-<N>.json`. Berhenti lebih awal jika halaman mengembalikan 0 item. Parse semua ke daftar kandidat gabungan.

**Langkah 2 — Perluas `all` / `best`**
Jika `all` atau `best` ada di kode skill: perluas ke set lengkap 12 kode. Gunakan skoring komposit peak-fit.

**Langkah 3 — Terapkan gerbang software-only**
Filter daftar kandidat menggunakan aturan Software-Only Gate di atas. Tandai program yang dikecualikan sebagai `[EXCLUDED: hardware/physical]` — jangan skor. Jika program borderline (mis. tipe scope `other` tetapi deskripsi jelas software), simpan.

**Langkah 4 — Skor first-pass pada data list**
Skor semua kandidat tersisa menggunakan deskripsi + scope parsial dari respons list. Ambil top 30 berdasarkan skor first-pass.

**Langkah 5 — Detail fetch untuk kandidat teratas**
Ambil detail penuh untuk 30 kandidat first-pass teratas: `GET /programs/<slug>` → `_tmp/ywh-detail-<slug>.json`. Batch dalam grup 4 panggilan paralel. Tetap dalam anggaran 30 panggilan (4 halaman list + hingga 26 detail fetch; jika lebih, ambil top 26 saja).

**Langkah 6 — Re-skoring dengan data scope penuh**
Re-skoring kandidat yang detail-fetch menggunakan aset scope lengkap, tipe scope, daftar qualifying/non-qualifying vuln, dan teks aturan dari respons detail. Peringkat akhir: top 15.

**Langkah 7 — Output**

Untuk `match <specific codes>` — output tabel:
```
## YWH Match — auth, idor  (X programs fetched · Y excluded as hardware/physical · Z scored)

| # | Program | Score | Max Reward | Scope | Top skills | Key signals | Slug |
|---|---------|-------|------------|-------|------------|-------------|------|
| 1 | Acme Platform | 91 | €2,000 | 6 web + 2 api | auth(94) idor(87) | /api/auth scope, OAuth2 + MFA in desc, /v2/users/{id} path | acme-platform |
...

To import: /ywh import <slug>
```

**Kolom key signals**: daftar 2–3 sinyal paling konkret (path scope spesifik yang ditemukan, kata kunci persis yang cocok, nilai reward chart). Bukan generik — spesifik.

Untuk `match all` — output tabel menggunakan kolom skor komposit. Beri label 3 skill puncak per program.

Untuk `match best` — **format brief per-program yang kaya**:
```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
#1 · Acme Payments Platform                         [acme-payments]
Max reward: €2,000 (Critical) | 6 web + 2 API assets
Composite: 89  Peak skills: financial-idor (94) · auth (88) · idor (72)

Why it matches:
→ /api/v2/accounts/{id} and /api/v2/payments/{id} in scope — classic IDOR surface
→ OAuth2 + 2FA described in overview — auth lifecycle present
→ Multi-tenant SaaS with org-level billing objects — priv-esc angle
→ Reward chart: Critical €2,000 / High €900 / Medium €300

What it IS: B2B payment SaaS with API-first architecture. Web dashboard + REST API.
What it's NOT: No hardware. No IoT. Pure software platform.
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

#2 · ...
```

Baris **"What it IS / What it's NOT"** wajib di mode `best` — tulis dalam bahasa polos agar Anda dapat memindai daftar dengan cepat.

---

## Mode: `search <keyword>`

1. Ambil halaman 1–6 (`/programs?page=<N>&pagination=50`).
2. Terapkan gerbang software-only untuk mengecualikan program hardware/physical.
3. Filter sisanya: `title` ATAU `description` mengandung keyword (case-insensitive).
4. Urutkan berdasarkan hadiah maks menurun.
5. Tampilkan top 15.

Output:
```
## YWH Search — "fintech"  (X programs matched after software filter)

| # | Program | Max Reward | Scope | Match context | Slug |
|---|---------|------------|-------|--------------|------|
| 1 | Acme Bank | €3,000 | 4 web | "fintech platform for SME banking..." | acme-bank |
...

To import: /ywh import <slug>
```

---

## Mode: `import <slug>`

1. Ambil: `GET https://api.yeswehack.com/programs/<slug>` → `_tmp/ywh-detail-<slug>.json`
2. Parse menggunakan cuplikan detail. Petakan field:

| field import-program | Sumber YWH API |
|---------------------|----------------|
| `program_name` | `.title` |
| `slug` | `.slug` (huruf kecil, strip karakter khusus) |
| `platform` | `"Yeswehack"` |
| `program_url` | `"https://yeswehack.com/programs/<slug>"` |
| `description` | `.description` (strip tag HTML) |
| `in_scope_web` | `.scope[]` di mana `.type == "web"` → `.asset` |
| `in_scope_api` | `.scope[]` di mana `.type == "api"` → `.asset` |
| `in_scope_mobile_android` | `.scope[]` di mana `.type == "mobile-android"` → `.asset` |
| `in_scope_mobile_ios` | `.scope[]` di mana `.type == "mobile-ios"` → `.asset` |
| `in_scope_other` | `.scope[]` di mana type bukan web/api/mobile → `.asset` |
| `out_of_scope` | aset `.out_of_scope[]` + ekstrak bagian OOS dari `.guidelines` |
| `rewards` | `.reward_chart` → terapkan formula rentang YWH (Critical tetap; High = High–Critical; Medium = Medium–High; Low = Low–Medium) |
| `restrictions` | `.guidelines` — ekstrak kalimat mengandung "do not", "forbidden", "prohibited", "not allowed", "must not" |
| `qualifying_vulns` | `.qualifying_vulnerability_types[].name` |
| `non_qualifying_vulns` | `.non_qualifying_vulnerability_types[].name` |
| `avg_reward` | rata-rata Low + Medium + High dari reward_chart |

3. Setelah field diekstrak, **lanjutkan dengan semua langkah dari perintah `/import-program`** — klasifikasi hadiah Step 0 hingga ringkasan Step 5 — menggunakan data yang diekstrak sebagai input program yang di-parse.

4. Setelah scaffold selesai:
```powershell
node "$CLAUDE_PROJECT_DIR/.claude/tools/local/notify.mjs" \
-Type notification -Target "<slug>" \
-Message "Imported YWH program: <title> | Max: €<maxReward> | <scopeCount> assets | /ywh import"
```

---

## Penanganan Error

- API 4xx/5xx pada list: laporkan, berhenti, sarankan mencoba lagi.
- Slug program tidak ditemukan (404): beri tahu pengguna untuk memverifikasi di `https://yeswehack.com/programs/<slug>`.
- Semua hasil dikecualikan oleh gerbang software: laporkan jumlah yang dikecualikan, sarankan `search` dengan keyword untuk mempersempit secara berbeda, atau `match best` untuk pass penuh.
- Anggaran WebFetch habis (>30 panggilan): hentikan detail-fetching, re-skoring kandidat tersisa pada data level-list, tandai di output program mana yang diskor tanpa detail penuh.
- Nol kecocokan setelah skoring: perluas — sarankan menggabungkan lebih sedikit kode skill atau gunakan `all`.
