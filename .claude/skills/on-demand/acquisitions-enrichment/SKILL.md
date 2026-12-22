````markdown
---
name: acquisitions-enrichment
description: GUNAKAN SKILL INI setelah `import-program` atau sebagai bagian dari `ct-enum` untuk memperluas permukaan target ke brand induk / saudara / yang diakuisisi. Menarik dari Wikipedia, Crunchbase, filing SEC, halaman portofolio brand. Infra multi-tenant sering berbagi auth/SSO lintas brand yang diakuisisi — kerentanan menyebar. SELALU jalankan untuk holding company yang dikenal (LVMH, Ferrero, Scout24, RAS, THG, Bupa, HDFC, Telefonica, Apple).
---

# Pengayaan Akuisisi / Anak Perusahaan

## Kapan Memuat
- Setelah `import-program` — isi konteks induk/saudara
- Selama `ct-enum` — untuk menemukan domain brand yang berdekatan
- Ketika jejak CT target tipis dan Anda mencurigai akuisisi tersembunyi di tempat lain
- Saat menyiapkan sesi batch lintas portofolio holding company luxury / food / SaaS / fintech

## Mengapa ini penting
Organisasi tech perusahaan induk biasanya menjalankan yang berikut secara bersama:
- SSO / IdP (ADFS, Okta, Azure AD)
- MDM (Worx, Intune, MobileIron)
- Sistem HR (SuccessFactors, Workday)
- Email (Office 365, Google Workspace)
- CDN, host aset
- Kadang DB pelanggan bersama

Bug yang ditemukan pada `parent.com/login` mungkin ada verbatim pada setiap brand yang diakuisisi `*-acquired.com/login` karena semuanya mengenai backend yang sama. **Satu PoC, beberapa program.**

Tetapi juga — sebagian besar program bug bounty mencakup SATU domain. Pollinasi silang intel untuk **inspirasi**; hanya uji apa yang secara eksplisit ada dalam brief program.

---

## Step 1 — Ambil halaman induk / about

```
WebFetch https://en.wikipedia.org/wiki/TARGET_COMPANY
prompt: List parent company, subsidiaries, acquired companies, brand portfolio. Include acquisition dates and current ownership status.
```

Jika halaman Wikipedia target ada, biasanya memiliki bagian "Acquisitions" atau "Subsidiaries". Tarik dan strukturkan.

## Step 2 — Cross-reference dengan situs korporat

```
WebFetch https://target.com/about
WebFetch https://target.com/brands
WebFetch https://target.com/our-companies
```
Sebagian besar grup yang menghadap konsumen mencantumkan brand di sini.

## Step 3 — Filing SEC (induk yang terdaftar di AS)

```
WebFetch https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=TARGET_TICKER&type=10-K
```
Filing 10-K mencantumkan setiap anak perusahaan di Exhibit 21. Sumber paling otoritatif.

## Step 4 — Profil Crunchbase (alternatif)

```
WebFetch https://www.crunchbase.com/organization/TARGET
prompt: List acquisitions (date, name, amount). List investors and parent.
```

## Step 5 — Bangun tabel inferensi

Untuk setiap induk / saudara / sub:

| Brand | Domain | Status | Shared infra likely? |
|---|---|---|---|
| Parent | parent.com | owns target | yes — SSO, MDM, HR |
| Sister 1 | sister1.com | sibling under parent | yes if same division |
| Acquired 2022 | acq.com | wholly owned | partial — often migrating to parent infra |

## Step 6 — Jalankan CT enum pada setiap domain terkait

Untuk setiap domain terkait:
```
WebFetch https://rapiddns.io/subdomain/RELATED.com?full=1
```
Cari pola hostname bersama:
- ADFS bersama: `adfs.parent.com` DAN `adfs.acquired.com`
- LB bersama: `acme.parent.com` DAN `acme.acquired.com`
- Sisa migrasi: `legacy-acquired.parent.com`

## Step 7 — Tulis ke target

Tambahkan ke `targets/[slug]/notes/acquisitions-YYYY-MM-DD.md`:

```
# Acquisitions / Group Context — [target] — [date]

## Parent / Group
- Parent: [name] (acquired/founded YEAR)
- Holding company: [name]
- Stock ticker: [TICKER if listed]

## Sister Brands (same parent)
- [brand] [brand-domain] — [division]
- ...

## Acquisitions by Target
- [date] [acquired company] [now-domain] — [amount if disclosed] — [integration status]
- ...

## Shared infrastructure inference
- SSO: [adfs.X / login.X] — likely shared with [list]
- MDM: [worxmdm.X] — confirm by hostname pattern across brands
- HR: [hcm.X / successfactors.X] — likely shared

## Cross-target hunt threads
- Bug pattern on [brand]/[endpoint] → check sibling [brand-domain]/[same-endpoint]
- Pre/post-acquisition migration leftover endpoints (often less-hardened)

## Scope note
Only [brand-domain] is in scope per [Bugcrowd|YWH|HackerOne] program. Sister brands
have separate (or no) programs — use this table for inspiration, not for testing.
```

---

## Cheat sheet grup induk yang dikenal (sudah dipetakan sesi ini)

Sudah dipetakan untuk daftar target Mudhaxk — gunakan sebagai titik awal:

| Parent | Brands (some in our scope) | Shared infra patterns |
|---|---|---|
| **LVMH** | tag-heuer (in scope), guerlain, givenchy, mufe, Bulgari, Hublot, Zenith, Tiffany, Chaumet, Dior, Fenty, Buly, Sephora, Loewe, Celine, Fendi, Acqua di Parma | shared LVMH-WJ (Watches & Jewellery) infra; `*-esav-lvmhwj-*` hostnames; AKENEO PIM patterns |
| **Ferrero** | ferrara-candy, fine-biscuits, Burton's, Fox's, Thorntons, Halo Top (Wells), Fannie May, Nestlé US sweets | ADFS at adfs.ferrero.com / adfstest.lu.ferrero.com; worxmdm; csuconnect |
| **Scout24** (legacy split) | autoscout24, immoscout24 (now separate H&F + Blackstone) | Confluence/Jira at *.autoscout24.com; broker portals on immobilienscout24.de |
| **Ringier Axel Springer** | tutti-ch + Swiss Scout24 brands, AnibisJob | Swiss classifieds shared backend |
| **THG (The Hut Group)** | the-hut-group + 40+ brands (Lookfantastic, Myprotein, etc.) | loginservice.thg.com central; `checkout-*` per brand on shared infra; Ingenuity B2B platform |
| **Bupa Group** | bupa-australia + UK/Spain/HK/Chile/Saudi/Asia | each country = separate program; shared `caasi` cluster pattern |
| **HDFC Group** | hdfc-bank + HDFC Life/Securities/ERGO/AMC/Credila | only `hdfcbank.com` in scope |
| **Apple** | apple Services + Beats, Beddit, Shazam, Texture, Workflow, Dark Sky, NextVR, AuthenTec, etc. | most subsidiaries integrated into Apple infra; subsidiary websites usually NOT in ASB scope unless Apple owns/operates |
| **Telefonica SA** | telefonica-germany (O2 DE) + Movistar ES, O2 UK, O2 CZ, Vivo BR | each country has separate program/scope |
| **Shiji Group** | shiji-daylight-PMS + Hetras, MyCheck, ReviewPro, Infrasys, Stayntouch (partial), Concept Software | `support-intl-*` pattern indicates shared support infra; per-acquisition codebases |
| **Storytel** | storytel + Audiobooks.com, Mofibo (DK), Anaconda (ES), Norstedts, Studentlitteratur | country-prefixed subdomains; shared subscription auth |
| **Vinci SA** | vinci-energies + Vinci Construction, Autoroutes; brands Actemium, Axians, Omexom, Citeos | webfactory CMS shared across BU |
| **Codat** | independent | no parent — but customers (Sage, Xero, QuickBooks, FreeAgent) flow through Codat infra |
| **Paddle** (acquired ProfitWell 2022) | profitwell + Paddle billing | shared auth post-merger; verify |
| **Sezzle** | independent | acquired PrimaHealth Credit |
| **Xero** | xero + Hubdoc, Tickstar, Planday, LOCATE, Instafile (acq.), Waddle (divested), WorkflowMax (sunset) | acquired-product subdomains share `xero.com` SSO |
| **Desjardins** | desjardins + Coast Capital Savings, State Farm Canada (auto/property) | `coastcapital.desjardins.com` confirms infra integration |

Perbarui tabel ini saat program baru diimpor.

---

## Pohon keputusan output
- Grup memiliki daftar anak perusahaan yang kaya → tulis catatan akuisisi lengkap + jalankan CT pada 3 saudara teratas
- Grup memiliki 1-2 brand yang diakuisisi → sebutkan di dork-supplement target, tanpa file terpisah
- Target independen → satu baris "no acquisitions found"; lewati Step 6

## Skill terkait
- `import-program` — berjalan dulu; skill ini memperkaya outputnya
- `ct-enum` — berjalan terhadap domain terkait yang ditemukan
- `subdomain-takeover` — domain brand yang diakuisisi sering memiliki CNAME dangling yang tersisa dari migrasi
````
