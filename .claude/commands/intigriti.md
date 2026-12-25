---
description: Riset program publik Intigriti — cocok dengan skill, difilter hanya software/web/API, dengan skoring detail-fetch. Kode skill: auth · idor · financial-idor · priv-esc · state · oauth · saml · race · pii · wide · api · cspt — atau gunakan "all" untuk sweep spesialisasi penuh.
argument-hint: "match <skill-code(s) | all | best> | search <keyword> | import <handle> | (no args = skill code reference)"
---

# Peneliti Program Intigriti

Intigriti adalah platform bug bounty berbasis di Belgia (EU-native, GDPR). Data program bersifat publik dan tanpa autentikasi melalui dua sumber yang saling melengkapi:

- **Dump terstruktur (curl):** `arkadiyt/bounty-targets-data` menerbitkan `intigriti_data.json` — diperbarui setiap jam, **semua ~128 program publik dalam satu file** dengan target in-scope/out-of-scope penuh, tipe target, deskripsi per-target, tier aset, dan bounty min/max + mata uang. Ini adalah padanan tanpa-auth dari REST API YWH, tetapi datang dalam **satu fetch tanpa paginasi** — permukaan penemuan paling bersih dari semua perintah platform.
- **Halaman detail (WebFetch):** `https://app.intigriti.com/programs/<company>/<handle>/detail` — **sepenuhnya publik, tanpa login wall**. Merender brief program lengkap: deskripsi/gambaran umum, tabel scope, matriks hadiah severity × tier aset, aturan pengujian, dan kategori out-of-scope. Ini adalah padanan Intigriti dari detail API YWH / `data-props` Bugcrowd.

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
/intigriti                              → show this reference
/intigriti match auth idor              → programs strong for auth + idor
/intigriti match all                    → full specialization sweep, table output
/intigriti match best                   → full sweep, detailed per-program briefs
/intigriti search fintech               → keyword search
/intigriti import aikido                → scaffold workspace from Intigriti page
```

---

## Gerbang Software-Only (WAJIB — jalankan sebelum skoring apa pun)

**Filter ini tidak dapat ditawar.** Hanya program software, web, mobile, dan network-facing yang masuk scope untuk pengujian. Hardware, firmware, dan perangkat fisik dikecualikan kecuali juga mengekspos permukaan software yang memenuhi syarat.

### Kriteria pengecualian — HARD EXCLUDE program jika KETIGANYA benar:

1. **Tipe scope HANYA berisi tipe non-software**: entri `targets.in_scope` program tidak memiliki entri `url`, `wildcard`, `android`, `ios`, atau `other` yang mengandung software — hanya `device`, `iprange` yang jelas hardware/OT, atau `other` yang jelas fisik.

2. **Deskripsi hardware-primary**: brief program (atau deskripsi per-target) terutama menjelaskan perangkat fisik, firmware tertanam, atau peralatan industri (BUKAN dashboard web, API, atau app yang kebetulan terhubung ke hardware).

3. **Tidak ada permukaan software disebutkan**: baik brief maupun deskripsi per-target tidak memuat → "web portal", "web app", "dashboard", "REST API", "GraphQL", "mobile app", "iOS", "Android", "SaaS", "cloud platform", "management console", "web interface", "developer API".

### JANGAN exclude jika salah satu berikut berlaku:
- Scope mencakup setidaknya satu target `url`, `wildcard`, `android`, atau `ios` → simpan (uji permukaan software)
- Deskripsi per-target menyebut web portal, dashboard, atau API meskipun hardware adalah produk utama → simpan
- Program adalah cloud platform, tool SaaS, atau layanan jaringan yang menyebut hardware secara insidental → simpan
- Tipe target adalah `other`/`device`/`iprange` tetapi deskripsi jelas tentang software → simpan

### Kata kunci sinyal pengecualian (gunakan untuk menandai kandidat untuk review, bukan auto-exclude sendiri):
Istilah hardware-primary: "firmware", "IoT device", "embedded system", "smart lock", "smart camera", "wearable device", "medical device hardware", "industrial controller", "SCADA", "PLC", "router firmware", "smart home hub", "automotive ECU", "vehicle firmware", "printer firmware", "physical security"

> **Catatan Intigriti:** tipe target `iprange` dan `device` muncul (mis. vendor automotive, OT). `iprange` yang di depan layanan web/API ada dalam scope; `iprange`/`device` yang murni perangkat keras/jaringan tanpa permukaan software adalah hal utama yang ditangkap gerbang ini. Set publik Intigriti sebagian besar web/API/mobile — pengecualian jarang.

---

## Model Skoring

### Skor skill (0–100 per kode skill)

Skor setiap program untuk setiap skill yang diminta. Gunakan sinyal dari:
1. Teks brief / gambaran umum program (hanya halaman detail — lihat adaptasi skoring di bawah)
2. Target scope: nilai `endpoint`, `type` target, `description` per-target, dan tier `impact` aset (Tier 1/2/3)
3. Plafon hadiah (`max_bounty`) — hadiah lebih tinggi di vertikal relevan = sinyal lebih kuat untuk `pii` dan `financial-idor`

**auth** — sinyal (cap di 100):
- Kata kunci (di brief atau deskripsi per-target): login, authentication, SSO, MFA, 2FA, OTP, "password reset", OAuth, SAML, session, JWT, token, "account management", "user management", "access control", identity, "sign in", "sign up" → +8 masing-masing (cap 56)
- Fragmen endpoint scope: /auth, /login, /oauth, /sso, /account, /session, /token, /forgot, /reset, /verify, /2fa, /mfa, /password → +6 masing-masing (cap 42)
- Bonus: scope mencakup target `url` atau `wildcard` → +10

**idor** — sinyal:
- Kata kunci: profile, organization, team, resource, collaboration, workspace, project, document, "user data", "account data", "object", entity, record, member, tenant, "shared data" → +7 masing-masing (cap 49)
- Fragmen endpoint scope: /api/, /v1/, /v2/, /profile, /account, /org, /team, /user, /member, /project, /document, /resource → +7 masing-masing (cap 49)
- Scope mencakup `url` berbentuk API (endpoint cocok `api.` atau `/api/` atau `/graphql`) → +15; mencakup `url`/`wildcard` apa pun → +10

**financial-idor** — sinyal:
- Kata kunci: payment, invoice, billing, subscription, financial, transaction, order, payout, revenue, fintech, bank, wallet, money, commerce, checkout, "payment gateway", ledger → +10 masing-masing (cap 70)
- Fragmen endpoint scope: /payment, /invoice, /billing, /order, /transaction, /payout, /wallet, /checkout, /refund, /transfer, /balance → +10 masing-masing (cap 50)
- Cap total di 100

**priv-esc** — sinyal:
- Kata kunci: admin, role, permission, privilege, organization, enterprise, workspace, tenant, "access level", "user management", "team management", "multi-tenant", "role-based", RBAC → +10 masing-masing (cap 60)
- Fragmen endpoint scope: /admin, /manage, /role, /permission, /settings/users, /settings/team, /internal, /superadmin → +10 masing-masing (cap 50)
- Cap total di 100

**state** — sinyal:
- Kata kunci: workflow, "multi-step", reservation, booking, checkout, approval, request, process, lifecycle, "order management", pipeline, wizard, flow → +12 masing-masing (cap 60)
- Scope mencakup `url`/`wildcard` DAN target berbentuk API → +20
- Jumlah target in-scope > 3 → +20

**oauth** — sinyal:
- Kata kunci: OAuth, OIDC, "OpenID", "social login", "third-party login", "Google login", "GitHub login", "Microsoft login", "sign in with", SSO, "identity provider", federation → +15 masing-masing (cap 75)
- Fragmen endpoint scope: /oauth, /auth/google, /auth/github, /auth/microsoft, /.well-known/openid-configuration, /connect, /authorize, /callback → +10 masing-masing (cap 50)
- Cap total di 100

**saml** — sinyal:
- Kata kunci: SAML, "enterprise SSO", LDAP, "Active Directory", "identity provider", "service provider", "SP-initiated", IdP, federation, "single sign-on" → +20 masing-masing (cap 80)
- Fragmen endpoint scope: /saml, /sso, /acs, /metadata, /adfs, /idp → +15 masing-masing (cap 60)
- Cap total di 100

**race** — sinyal:
- Kata kunci: booking, reservation, coupon, discount, limited, quota, concurrent, "real-time", lottery, "flash sale", voucher, promo, stock, inventory, seat → +12 masing-masing (cap 60)
- Scope mencakup target `url`/`wildcard` atau berbentuk API → +20
- Jumlah target in-scope > 2 → +20

**pii** — sinyal:
- Kata kunci: healthcare, patient, medical, hospital, EHR, health, HIPAA, financial, bank, insurance, KYC, "identity verification", passport, "driver's license", selfie, children, school, GDPR, "personal data", "sensitive data", "regulated" → +15 masing-masing (cap 75)
- Bounty maks ≥ 1,500 → +25
- Bounty maks ≥ 3,000 → +40 (menimpa bonus ≥1,500, jangan ditumpuk)

**wide** — sinyal:
- Jumlah target in-scope 5–9 → +30; jumlah ≥ 10 → +55
- Scope mencakup satu atau lebih target `wildcard` → +20
- Scope mencakup ≥ 3 tipe target berbeda (mis. url + wildcard + android + ios) → +25

**api** — sinyal:
- Kata kunci: API, "developer platform", REST, GraphQL, gRPC, "API-first", microservice, SDK, integration, "API access", "developer API", "API gateway" → +10 masing-masing (cap 60)
- Scope mencakup `url` berbentuk API (endpoint cocok `api.`, `/api/`, `/graphql`, `/v1/`, `/v2/`) → +25
- Fragmen endpoint scope: /api/, /graphql, /v1/, /v2/, api.*, /swagger, /openapi → +8 masing-masing (cap 40)

**cspt** — sinyal:
- Kata kunci: React, "Next.js", Vue, Angular, SPA, "single-page application", frontend, "progressive web app", "web application", "web platform" → +15 masing-masing (cap 60)
- Scope mencakup target web `url` atau `wildcard` → +20
- Bounty maks ≥ 500 → +20

### Adaptasi skoring Intigriti (baca sebelum skoring first-pass)

1. **Scope-first, bukan description-first.** Dump terstruktur **tidak memiliki deskripsi pemasaran tingkat atas** — tetapi membawa teks `description` per-target yang kaya (≈787 di seluruh set), `type` target eksplisit, path endpoint, dan tier `impact` aset. Skoring first-pass berjalan hampir seluruhnya pada **scope + nama program + deskripsi per-target**, yang *lebih* konkret daripada first pass tagline-only H1. Brief program penuh ditarik nanti (detail-fetch) untuk re-skoring.
2. **Bonus tier aset.** Intigriti melabeli setiap target in-scope dengan tier `impact`: **Tier 1 (payout tertinggi) / Tier 2 / Tier 3 / No Bounty**. Ketika target yang mendorong skor sebuah skill adalah **Tier 1**, tambahkan **+10** ke skill itu (cap tetap 100) — permukaan Tier 1 adalah tempat program membayar paling banyak. Target `No Bounty` menyumbang sinyal keluasan scope saja, tidak pernah sinyal hadiah.
3. **Normalisasi multi-mata uang.** `min_bounty`/`max_bounty` membawa `currency` (default EUR; beberapa USD, GBP). Bandingkan nilai numerik `value` langsung terhadap ambang € di atas — EUR/USD/GBP berada dalam ~20% satu sama lain, jadi band tier tidak bergeser. Tampilkan simbol mata uang asli di output; jangan konversi.

### Skor komposit untuk mode `all` / `best` (peak-fit, bukan rata-rata)

Hitung semua 12 skor skill individual. Komposit = skor top-1 × 0.50 + skor top-2 × 0.30 + skor top-3 × 0.20. Ini memberi penghargaan pada program yang unggul bahkan di satu skill Anda, bukan program yang medioker di seluruh dua belas.

---

## Pengumpulan Data: Sumber Publik Intigriti

### Tier 1 — Dump terstruktur (curl + node) — UTAMA, satu fetch mencakup semuanya

**Endpoint:** `https://raw.githubusercontent.com/arkadiyt/bounty-targets-data/main/data/intigriti_data.json`

Mengembalikan **array** JSON dari setiap program Intigriti publik (~128). Satu curl = seluruh permukaan penemuan — tanpa paginasi. Setiap elemen:

```
{
  id: "uuid",
  name: "Aikido Security: Bug Bounty Program",
  company_handle: "aikido",          // first URL path segment
  handle: "aikido",                   // second URL path segment
  url: "https://www.intigriti.com/programs/aikido/aikido/detail",
  status: "open",                     // all public entries are "open"
  confidentiality_level: "public",    // all entries here are "public"
  tacRequired: false,                 // Terms & Conditions acceptance required
  twoFactorRequired: false,           // 2FA required to access the program
  min_bounty: { value: 50,   currency: "EUR" },
  max_bounty: { value: 2500, currency: "EUR" },
  targets: {
    in_scope:     [ { type, endpoint, description, impact }, ... ],
    out_of_scope: [ { type, endpoint, description, impact }, ... ]
  }
}
```

**Nilai `type` target yang terlihat:** `url`, `wildcard`, `android`, `ios`, `device`, `iprange`, `other`, dan kadang kosong.
- `url` → host/endpoint (web atau API — bedakan berdasarkan bentuk endpoint)
- `wildcard` → gaya `*.example.com`
- `android` → endpoint adalah **nama package Android** (mis. `de.bmw.connected.mobile20.row`)
- `ios` → endpoint adalah **ID numerik App Store** (mis. `1519034860`)
- `device` / `iprange` / `other` → target non-web (hardware, blok IP, tautan marketplace, dll.)

**Nilai `impact`:** `Tier 1`, `Tier 2`, `Tier 3`, `No Bounty` (dan `Out of scope` pada entri OOS).

**Cuplikan fetch + parse:**
```bash
mkdir -p _tmp
curl -s "https://raw.githubusercontent.com/arkadiyt/bounty-targets-data/main/data/intigriti_data.json" -o _tmp/intigriti_data.json
node -e "
const fs = require('fs');
const d = JSON.parse(fs.readFileSync('_tmp/intigriti_data.json','utf8'));
d.forEach(p => {
const ins = (p.targets && p.targets.in_scope) || [];
const oos = (p.targets && p.targets.out_of_scope) || [];
console.log(JSON.stringify({
name: p.name,
company: p.company_handle,
handle: p.handle,
detailUrl: (p.url||'').replace('www.intigriti.com','app.intigriti.com'),
minBounty: p.min_bounty ? p.min_bounty.value : 0,
maxBounty: p.max_bounty ? p.max_bounty.value : 0,
currency:  p.max_bounty ? p.max_bounty.currency : 'EUR',
twoFA: p.twoFactorRequired, tac: p.tacRequired,
scopeCount: ins.length,
scopeTypes: [...new Set(ins.map(t => t.type || '(blank)'))],
tier1Count: ins.filter(t => t.impact === 'Tier 1').length,
wildcards:  ins.filter(t => t.type === 'wildcard').length,
endpoints:  ins.map(t => t.endpoint).join(' '),
descs:      ins.map(t => t.description || '').join(' • ').slice(0, 700),
oosCount:   oos.length
}));
});
"
```

**Aturan penggunaan ulang:** dump diperbarui setiap jam. Jika `_tmp/intigriti_data.json` sudah ada dari sesi ini, gunakan ulang — jangan curl ulang. Ini snapshot: program yang diluncurkan dalam jam terakhir mungkin hilang; fallback ke Tier 3 (listing resmi) atau fetch halaman detail langsung untuk handle yang diketahui.

### Tier 2 — Halaman detail program individual (WebFetch) — PUBLIK, brief lengkap

**URL:** `https://app.intigriti.com/programs/<company_handle>/<handle>/detail`

Bangun dari field `url` dump dengan menukar host `www.intigriti.com` → `app.intigriti.com` (URL `www` 308-redirect ke `app`, dan WebFetch tidak mengikuti redirect lintas-host secara otomatis — gunakan `app` langsung).

Halaman ini **sepenuhnya publik — tanpa login.** WebFetch mengembalikan brief yang dirender. Minta:
- **Deskripsi / gambaran umum program** (teks pemasaran/produk yang tidak dimiliki dump)
- **Tabel target in-scope** (aset, tipe, Tier)
- **Matriks hadiah** — Intigriti membayar pada grid **severity × tier aset**. Severity: **Low / Medium / High / Critical / Exceptional**. Tier aset: **Tier 1 / Tier 2 / Tier 3**. Setiap sel adalah jumlah € (atau $/£) tetap.
- **Aturan pengujian & rate limit** (mis. "maks 5 request/detik"), dan **kategori kerentanan out-of-scope**

Ini adalah sumber detail-skoring dan import — setara dengan detail API `/programs/<slug>` YWH.

### Tier 3 — Listing publik resmi (WebFetch) — penemuan FALLBACK

**URL:** `https://www.intigriti.com/researchers/bug-bounty-programs`

Direktori publik, **terpaginasi** (~7 halaman). Per program: nama, kategori industri, tipe program (bug bounty vs. responsible disclosure), rentang hadiah, deskripsi 1–3 kalimat, dan flag ("2FA Required", "T&C Required"). **Tidak ada JSON tertanam.** Gunakan hanya saat dump arkadiyt tidak dapat dijangkau atau Anda mencurigainya basi untuk program yang baru diluncurkan.

### Tier 4 — Cross-check mirror (curl) — CADANGAN

Jika arkadiyt down, `https://raw.githubusercontent.com/Osb0rn3/bugbounty-targets/main/programs/intigriti.json` adalah mirror crawler independen dari data publik yang sama. Struktur sedikit berbeda — parse secara defensif.

---

## Anggaran WebFetch / curl

| Mode | curl | Maks WebFetch | Strategi |
|------|------|-------------|----------|
| `match <codes>` | 1 | 25 | 1 curl (dump penuh) → skor first-pass pada scope → detail-fetch top 25 halaman program |
| `match all` | 1 | 40 | 1 curl → skor → detail-fetch top 40 halaman untuk re-skoring kaya |
| `match best` | 1 | 40 | 1 curl → detail-fetch top 40 untuk brief per-program |
| `search <keyword>` | 1 | 10 | 1 curl → filter client-side pada dump → detail-fetch hingga 10 kecocokan teratas untuk konteks |
| `import <handle>` | 1 | 1 | 1 curl (resolve handle → url + scope) + 1 halaman detail untuk deskripsi/matriks hadiah/aturan |

- Dump arkadiyt adalah satu **curl**, bukan WebFetch — jadi anggaran WebFetch dihabiskan hampir seluruhnya untuk halaman detail.
- Maks 4 panggilan WebFetch paralel per pesan tool.
- **Dua fase:** (1) satu curl membangun daftar kandidat penuh dan menskor first-pass pada scope; (2) detail-fetch top N halaman `app.intigriti.com` untuk brief program penuh dan re-skoring.

---

## Mode: `match <skill-codes | all | best>`

**Langkah 1 — Ambil dump terstruktur (satu curl)**
Jalankan cuplikan fetch + parse Tier-1 → tulis ke `_tmp/intigriti_data.json`. Bangun daftar kandidat gabungan dari semua program publik. (Gunakan ulang file jika sudah ada di sesi ini.)

**Langkah 2 — Perluas `all` / `best`**
Jika `all` atau `best` ada di kode skill: perluas ke set lengkap 12 kode. Gunakan skoring komposit peak-fit.

**Langkah 3 — Terapkan gerbang software-only**
Filter daftar kandidat menggunakan aturan Software-Only Gate. Tandai program yang dikecualikan `[EXCLUDED: hardware/physical]` — jangan skor. Set Intigriti sebagian besar software; pengecualian seharusnya sedikit (lihat program yang hanya `device`/`iprange` murni).

**Langkah 4 — Skor first-pass pada data scope**
Skor setiap kandidat tersisa menggunakan `name` program + `endpoint` + `description` per-target + `type` target + tier `impact` + `max_bounty`. Terapkan **bonus Tier-1** dan **normalisasi multi-mata uang** dari adaptasi skoring. Ambil top 40 (atau 25 untuk `match <specific codes>`) berdasarkan skor first-pass.

**Langkah 5 — Detail-fetch kandidat teratas**
WebFetch halaman `app.intigriti.com/programs/<company>/<handle>/detail` setiap kandidat teratas (host ditukar dari `url` dump). Batch dalam grup 4 paralel. Ekstrak: deskripsi/gambaran umum program, tabel scope penuh, matriks hadiah severity × tier, aturan pengujian, kategori OOS.

**Langkah 6 — Re-skoring dengan brief penuh**
Re-skoring kandidat yang detail-fetch menggunakan deskripsi program yang sekarang tersedia (dilipat ke sinyal kata kunci) plus matriks hadiah terkonfirmasi. Ini mempertajam dan membedakan skor melampaui first pass berbasis-scope saja. Peringkat akhir: top 15.

**Langkah 7 — Output**

Untuk `match <specific codes>` — tabel:
```
## Intigriti Match — auth, idor  (X public programs · Y excluded as hardware/physical · Z detail-scored)

| # | Program | Score | Max Reward | Scope | Top skills | Key signals | Handle |
|---|---------|-------|------------|-------|------------|-------------|--------|
| 1 | Acme Platform | 91 | €15,000 | 6 url + 2 wildcard (Tier 1) | auth(94) idor(87) | api.acme.com Tier 1, OAuth2+MFA in brief, /v2/users/{id} | acme/acme |
...

To import: /intigriti import <handle>
```

**Kolom key signals**: 2–3 sinyal konkret — endpoint in-scope spesifik, tier aset, kata kunci persis, plafon hadiah. Bukan generik.

Untuk `match all` — tabel menggunakan kolom skor komposit. Beri label 3 skill puncak per program.

Untuk `match best` — **format brief per-program yang kaya**:
```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
#1 · Acme Payments Platform                         [acme/acme-payments]
Max reward: €15,000 (Exceptional) | 6 url + 2 wildcard | Tier 1 assets | 2FA req
Composite: 89  Peak skills: financial-idor (94) · auth (88) · idor (72)

Why it matches:
→ api.acme.com (url, Tier 1) and dashboard.acme.com (url, Tier 1) — classic IDOR + auth surface
→ OAuth2 + 2FA described in brief — auth lifecycle present
→ *.acme.com wildcard in scope — wide surface, subdomain pivoting
→ Reward matrix: Exceptional €15,000 / Critical €8,000 / High €3,000 (Tier 1)

What it IS: B2B payment SaaS, API-first. Web dashboard + REST API + wildcard.
What it's NOT: No hardware. Pure software platform.
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

#2 · ...
```

Baris **"What it IS / What it's NOT"** wajib di mode `best` — bahasa polos, dapat dipindai.

---

## Mode: `search <keyword>`

1. Ambil dump (satu curl) → `_tmp/intigriti_data.json` (gunakan ulang jika ada).
2. Terapkan gerbang software-only.
3. Filter sisanya: `name` program ATAU `endpoint` in-scope ATAU `description` per-target mengandung keyword (case-insensitive).
4. Urutkan berdasarkan bounty maks menurun (normalisasi mata uang secara numerik).
5. Tampilkan top 15. Opsional detail-fetch beberapa teratas untuk "match context" lebih kaya (dalam anggaran).

Output:
```
## Intigriti Search — "fintech"  (X programs matched after software filter)

| # | Program | Max Reward | Scope | Match context | Handle |
|---|---------|------------|-------|--------------|--------|
| 1 | Acme Bank | €10,000 | 4 url + 1 wildcard | "payment API for SME banking…" (target desc) | acme/acme-bank |
...

To import: /intigriti import <handle>
```

---

## Mode: `import <handle>`

1. **Resolve handle.** Ambil dump (satu curl). Temukan program yang `.handle === <arg>`, ATAU `.company_handle === <arg>`, ATAU `<company_handle>/<handle> === <arg>`. Terima juga URL `app.intigriti.com`/`www.intigriti.com` penuh — parse segmen company/handle darinya.
- Jika tidak ditemukan di dump (program baru): coba `https://app.intigriti.com/programs/<arg>/<arg>/detail`; jika 404, catat input-required (`notify.mjs -Type input`) untuk meminta URL program. JANGAN scaffold scope kosong.

2. **Ambil halaman detail:** `https://app.intigriti.com/programs/<company_handle>/<handle>/detail` (host ditukar dari `url` dump). Publik, tanpa auth. Gunakan untuk deskripsi, matriks hadiah, dan aturan — dump menyediakan scope terstruktur + lantai/plafon bounty.

3. **Petakan field** (dump untuk scope/bounty, halaman detail untuk prosa):

| field import-program | Sumber Intigriti |
|---------------------|------------------|
| `program_name` | dump `.name` |
| `slug` | dump `.handle` (huruf kecil, strip karakter khusus; jika bentrok, gunakan `<company_handle>-<handle>`) |
| `platform` | `"Intigriti"` |
| `program_url` | `https://app.intigriti.com/programs/<company_handle>/<handle>/detail` |
| `description` | Gambaran umum program dari halaman detail (dump tidak memilikinya) |
| `in_scope_web` | dump in-scope di mana `type == "url"` dan endpoint berbentuk web (bukan `api.`/`/api/`/`/graphql`), plus `type == "wildcard"` → endpoint (+ label Tier) |
| `in_scope_api` | dump in-scope di mana `type == "url"` dan endpoint cocok `api.`, `/api/`, `/graphql`, `/v1/`, `/v2/` → endpoint (+ label Tier) |
| `in_scope_mobile_android` | dump in-scope di mana `type == "android"` → endpoint adalah **nama package** |
| `in_scope_mobile_ios` | dump in-scope di mana `type == "ios"` → endpoint adalah **ID App Store** (catat ini di baris aset) |
| `in_scope_other` | dump in-scope di mana `type` ∈ `other`/`device`/`iprange`/kosong → endpoint |
| `out_of_scope` | endpoint `.targets.out_of_scope[]` dump + kategori kerentanan OOS dari halaman detail |
| `rewards` | Matriks severity × tier aset dari halaman detail (lihat Intigriti Reward Table di bawah); gunakan `min_bounty`/`max_bounty` dump sebagai cek kewajaran lantai/plafon |
| `restrictions` | Aturan engagement halaman detail — rate limit (mis. "maks 5 req/detik"), no-DoS, batas scanner, pembatasan prod |
| `qualifying_vulns` | Tipe kerentanan "in scope" halaman detail, jika tercantum |
| `non_qualifying_vulns` | Kategori kerentanan out-of-scope halaman detail |
| `auth_notes` | dump `.twoFactorRequired` (2FA untuk mengakses program) + `.tacRequired` (penerimaan T&C) — catat keduanya |
| `avg_reward` | `.max_bounty.value` + mata uang dump sebagai plafon; halaman detail jika rata-rata diterbitkan |
| `special_notes` | Distribusi tier aset (berapa banyak Tier 1 vs Tier 2/3), jumlah wildcard, flag 2FA/T&C |

### Intigriti Reward Table (gunakan format ini — berbeda dari P1–P4 Bugcrowd dan Critical/High/Medium/Low YWH)

Hadiah Intigriti = **severity** (baris) × **tier aset** (kolom). Tarik jumlah sel € (atau $/£) persis dari halaman detail. Ini adalah **Tier A — paying eksplisit** (jumlah diterbitkan) per klasifikasi hadiah import-program.

```
## Reward Tiers
| Severity | Tier 1 | Tier 2 | Tier 3 |
|----------|--------|--------|--------|
| Exceptional | €15,000 | €X | €X |
| Critical    | €8,000  | €X | €X |
| High        | €3,000  | €X | €X |
| Medium      | €X      | €X | €X |
| Low         | €50     | €X | €X |
```
- Hanya sertakan kolom tier yang benar-benar diterbitkan program (beberapa hanya mendefinisikan Tier 1).
- Hilangkan baris `Exceptional` jika program tidak menggunakannya.
- Jika halaman detail menampilkan rentang datar alih-alih matriks, render tabel sederhana `| Severity | Range |` dan catat "flat (no asset-tier split)".

4. Setelah field diekstrak, **lanjutkan dengan semua langkah dari `/import-program`** — klasifikasi hadiah Step 0 hingga ringkasan Step 5 — menggunakan data yang diekstrak sebagai input program yang di-parse. (Klasifikasi hadiah akan menjadi Tier A — paying eksplisit.)

5. Setelah scaffold selesai:
```bash
node "$CLAUDE_PROJECT_DIR/.claude/tools/local/notify.mjs" \
-Type notification -Target "<handle>" \
-Message "Imported Intigriti program: <name> | Max: <currency><maxReward> | <scopeCount> assets (<tier1Count> Tier 1) | 2FA:<yes/no> | /intigriti import"
```

---

## Penanganan Error

- **curl arkadiyt mengembalikan kosong / non-JSON / 404:** path branch `main` mungkin telah bergeser. Retry sekali; lalu fallback ke mirror Tier-4 (`Osb0rn3/bugbounty-targets/main/programs/intigriti.json`), lalu ke listing resmi Tier-3 (`www.intigriti.com/researchers/bug-bounty-programs`). Tandai di output sumber mana yang digunakan.
- **Halaman detail mengembalikan pemberitahuan redirect** (`www` → `app`): fetch ulang URL `app.intigriti.com` secara langsung. Selalu bangun URL detail dengan host `app`.
- **Halaman detail sparse / hanya shell:** jarang (ini SSR publik). Fallback ke skoring/import pada scope + deskripsi per-target dump saja; tandai bahwa brief program tidak tersedia.
- **Handle tidak ditemukan di dump saat import:** program mungkin baru atau privat. Coba langsung `app.intigriti.com/programs/<arg>/<arg>/detail`; jika 404, input-required lokal (`notify.mjs -Type input`) untuk URL — jangan pernah scaffold scope kosong.
- **Semua hasil dikecualikan oleh gerbang software:** laporkan jumlahnya dan sarankan `search <keyword>` atau `match best` untuk pass penuh. (Seharusnya sangat jarang di Intigriti.)
- **Nol kecocokan setelah skoring:** perluas — gabungkan lebih sedikit kode skill atau gunakan `all`.
- **Rate limited:** GitHub raw dan `app.intigriti.com` statis dan ringan; beri jarak panggilan WebFetch 1–2 detik jika perlu.

## Catatan Khusus Intigriti

- **Satu curl = seluruh set publik.** `intigriti_data.json` per jam arkadiyt membawa semua ~128 program publik dengan in/out scope penuh, tipe target, deskripsi per-target, tier aset, dan lantai/plafon bounty — tanpa paginasi, tanpa masalah rendering JS. Ini permukaan penemuan paling bersih dari semua perintah platform; kesulitan direktori-JS H1 dan scraping SPA Standoff tidak berlaku di sini.
- **Halaman detail publik.** `app.intigriti.com/programs/<company>/<handle>/detail` merender brief penuh (deskripsi, scope, matriks hadiah, aturan) tanpa login. Gunakan untuk re-skoring detail dan import — ini padanan detail-API YWH.
- **Bentuk URL:** `/programs/<company_handle>/<handle>/detail`. `company_handle` dan `handle` sering cocok (mis. `aikido/aikido`) tetapi tidak selalu (mis. `lansweeper/lansweeper1`). Selalu baca keduanya dari dump; jangan asumsikan keduanya sama.
- **Tier aset, bukan scope rank.** Intigriti memberi tier setiap *target* (Tier 1 = payout tertinggi, turun ke No Bounty), berbeda dari scopeRank tingkat program Bugcrowd. Program dengan target auth/API Tier 1 adalah EV lebih tinggi — model skoring menerapkan bonus Tier-1.
- **Bentuk hadiah:** matriks severity (Low/Medium/High/Critical/**Exceptional**) × tier aset (1/2/3). Plafon publik tertinggi di set mencapai **€100,000** (mis. program unggulan), dengan €15k–€30k umum di puncak. Mata uang default EUR; beberapa program menetapkan harga dalam USD/GBP.
- **Flag akses:** `twoFactorRequired` dan `tacRequired` di dump. Program yang memerlukan 2FA menambah sedikit gesekan tetapi sering kurang ramai — catat keduanya saat import.
- **EU-native / GDPR.** Cocok kuat untuk skill `pii` kami pada vertikal healthcare/finance — GDPR (dan data kategori khusus di bawah Art. 9 / Art. 8 untuk anak di bawah umur) menaikkan harga dampak. Kompetisi moderat — kepadatan lebih rendah daripada H1/Bugcrowd.
- **Encoding mobile:** endpoint `ios` adalah ID numerik App Store; endpoint `android` adalah nama package. Resolve ke nama app yang dapat dibaca manusia saat import bila memungkinkan.
