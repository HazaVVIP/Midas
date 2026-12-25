---
name: report-writer
description: GUNAKAN SKILL INI setiap kali menulis laporan bug. Menghasilkan laporan siap-kirim yang ringkas, teknis, tanpa hype atau teks hiasan. Gunakan segera saat finding terkonfirmasi — tulis laporan saat Anda membangun PoC, bukan setelahnya.
---

# Report Writer

## **WAJIB — lookup VRT sebelum menetapkan severity**

Sebelum menulis severity P1-P4 apa pun di header finding, **grep VRT Bugcrowd yang di-cache** untuk path yang paling cocok:

```bash
grep -E "(YOUR_BUG_CLASS_KEYWORDS)" .claude/references/bugcrowd-vrt-flat.md
```

VRT yang di-cache ada di `.claude/references/bugcrowd-vrt-flat.md` (refresh dengan `bash .claude/references/refresh-vrt.sh` jika lebih dari 90 hari — Bugcrowd memperbarui taksonomi kira-kira tiap kuartal).

**Jika severity yang Anda maksud LEBIH TINGGI dari entri VRT yang cocok, turunkan.** Dokumentasikan path VRT di header finding:

```markdown
**Severity:** P5 (Informational) per Bugcrowd VRT
**VRT path:** `sensitive_data_exposure.visible_detailed_error_page.descriptive_stack_trace`
```

Kesalahan over-rating umum (jangan diulang):
- Pengungkapan stack-trace / halaman error verbose → **P5** (bukan P4)
- Miskonfigurasi CORS pada data PUBLIK tanpa chain auth → **P5** (bukan P3)
- Pengungkapan IP internal / versi / banner → **P5** (bukan P4)
- Versi software usang tanpa CVE spesifik yang dapat dieksploitasi terbukti → **P5** (bukan P3-P4)
- Kandidat subdomain takeover tanpa PoC terkonfirmasi → **P5** sampai terkonfirmasi (lalu **P3**)

Jika ragu, skill validator (`validator/SKILL.md` Step 0) menelusuri proses lookup.

## Template Laporan - Bug Chain

Gunakan template chain (Chain Overview → Gadget 1..N → Chain Impact → CVSS) ketika sebuah finding berdiri di atas lebih dari satu gadget/primitif terkonfirmasi. Untuk bug tunggal, gunakan template standar di bawah. Sertakan pula bagian negosiasi severity hanya bila laporan perlu mempertahankan tier lebih tinggi daripada penolakan awal triager.

## Prinsip Penulisan
- **Ringkas dan teknis.** Tanpa hiasan, tanpa hype, tanpa storytelling.
- **Ini, lalu itu.** Langkahnya adalah daftar bernomor. Setiap langkah satu tindakan.
- **Dampak bersifat konkret.** Bukan "this could allow an attacker to..." — katakan persis apa yang diizinkannya.
- **Justifikasi severity spesifik.** Faktor CVSS + cakupan terdampak + skenario serangan.
- **Tulis saat Anda mengeksekusi.** Dokumentasikan PoC saat melakukannya, bukan dari ingatan setelahnya.

---

## Tabel Keputusan Severity

Gunakan ini **sebelum** menetapkan severity apa pun. Jika severity yang Anda tetapkan berbeda lebih dari satu tier, jalankan `validator/SKILL.md` dulu.

| Kelas bug | Kondisi | Severity |
|-----------|-----------|---------|
| ATO (account takeover) | Pengguna mana pun → pengguna mana pun, tanpa interaksi korban | P1 |
| ATO | Memerlukan korban mengklik / sedang login | P2 |
| IDOR — write | Ubah/hapus data pengguna mana pun | P1–P2 (tergantung sensitivitas data) |
| IDOR — read | PII, kredensial, data finansial pengguna mana pun | P2 |
| IDOR — read | Data non-sensitif pengguna mana pun | P3 |
| Privilege escalation | Pengguna mana pun → akses admin/root | P1 |
| Privilege escalation | Naik role dalam tier privilege yang sama | P2–P3 |
| SQLi | Auth bypass / dump kredensial / OS RCE | P1 |
| SQLi | Blind dengan ekstraksi data terkonfirmasi | P2 |
| SSRF | Cloud metadata terkonfirmasi (kredensial AWS IAM diambil) | P1 |
| SSRF | Layanan admin internal atau DB dapat diakses | P1–P2 |
| SSRF | Blind OOB saja, tanpa eskalasi | P2 |
| XSS — stored | Aktif di panel admin atau lintas semua pengguna | P1–P2 |
| XSS — stored | Aktif untuk pengguna korban saja | P2 |
| XSS — reflected | Memerlukan phishing, tanpa chain | P3 |
| XSS — self | Hanya memengaruhi sesi penyerang sendiri | P4 / Invalid |
| Open redirect | Chain ke pencurian kode OAuth atau ATO | P2 |
| Open redirect | Tidak ada chain yang layak diidentifikasi | P4 |
| CSRF | Cookie auth tidak terlindungi, aksi sensitif terdampak | P3 |
| CMDi | Eksekusi perintah OS terkonfirmasi | P1 |
| XXE | Baca file kredensial / SSH key / cloud metadata | P1 |
| XXE | Blind OOB terkonfirmasi, tanpa baca kredensial | P2 |
| File upload | Web shell tereksekusi (RCE terkonfirmasi) | P1 |
| File upload | Stored XSS via SVG, tanpa jalur RCE | P2–P3 |
| File upload | Upload diterima tetapi tanpa eksekusi atau jalur serangan | P3 |
| Info disclosure | Private key, kredensial DB, token cloud | P2 |
| Info disclosure | Stack trace, versi framework saja | P4 |
| State corruption | Akun permanen tidak dapat diakses / hancur | P1 |
| Race condition | Transaksi duplikat / dampak finansial | P1–P2 |

---

## Pemisahan Meta vs Konten-Platform (KRITIS — alur pengiriman Mudhaxk)

**Pengguna menyalin dari `## Vulnerability:` (atau `### Summary` pada draf lama) sampai akhir file dan menempelkannya ke platform.** Apa pun DI ATAS `## Vulnerability:` adalah meta — anotasi lokal, field status, referensi silang internal — dan TIDAK ikut ditempel.

**Struktur wajib untuk setiap file laporan:**

```markdown
<!-- ─────────────── META — DO NOT PASTE INTO PLATFORM ────────────────
target: <slug>
severity-claim: P3
severity-vrt-path: broken_access_control_bac.idor.application_level
validator-status: pass | fail | pending
triager-step0-status: pass | fail | pending
evidence-type: live-runtime | code-review | hybrid
caido-finding-id: <id>
prior-rejection-risk: none | low | high
internal-refs: <free-form notes — S/C numbers, related primitive paths, etc.>
─────────────────────────────────────────────────────────────────── -->

## Vulnerability: [Type]
**Target:** [URL]
**Severity:** [P1-P4]
**CVSS3.1:** [e.g. 9.1 Critical — AV:N/AC:L/PR:N/UI:R/S:C/C:H/I:H/A:H]
**Impact:** [One-line concrete impact — what the attacker achieves]

### Summary
[2–3 sentences. What the vulnerability is. What an attacker can do with it.
No hedging. No "could potentially." State the impact directly.]

### Expected Behaviour
[What the application should do — e.g. reject unrecognized origins, validate ownership, require re-auth]

### Actual Behaviour
[What it actually does — e.g. executes arbitrary JS, returns another user's data, accepts any origin]

### Steps to Reproduce
Numbered steps, one action each. Any step that carries a code block or a
response/explanation needs blockquote-nesting to keep its number attached — see
"Steps to Reproduce — keep numbering intact" below. Steps with no code are just
`N. [action]`.

### Proof of Concept
[Exact curl command, JS payload, or HTTP request/response capture. Render each
request and each response as a SEPARATE fenced block, tagged to match its content
(`http` for raw HTTP, `json` for a JSON body, `bash` for a shell/curl command,
 `text` for plain output). Open and ALWAYS close each fence; leave one blank line
 before and after each block; never combine request and response in one block.]
 
 ### Impact Assessment
 [Why this is P1/P2/P3/P4. Concrete attack scenario. Affected scope.
 CVSS3.1 vector belongs in the header line, NOT here. No bullet-expansion of AV/AC/PR/UI/S/C/I/A.]
 
 ### Remediation
 [Specific fix — not generic advice. One paragraph max.]
 ```
 
 **Dilarang di dalam konten-platform (segala hal di bawah `## Vulnerability:`):**
 
 | Item terlarang | Mengapa | Apa yang harus dilakukan |
 |---------------|-----|-------------------|
 | Slug internal / nomor S / nomor C (`S5`, `C02`, `iter-3`) | Internal proyek, tidak berarti bagi triager | Referensi inline berdasarkan file:baris jika perlu: "the same defect at `pkg/foo/bar.go:142` is separately reported" |
 | Path relatif proyek yang tidak dapat di-resolve di luar repo (`see findings/foo.md`, `per primitives/bar.md`) | Triager tidak dapat mengikutinya | Inline konten yang relevan, ATAU hilangkan |
 | `validator-status:` / `triager-step0-status:` / field status apa pun | Pelacakan internal | Pindahkan ke blok META di atas |
 | Komentar HTML (`<!-- ... -->`) di mana pun di bawah `## Vulnerability:` | Tidak akan dirender di beberapa platform; menandakan draf | Hapus atau pindahkan ke META |
 | "see also our prior submission #ZC-XXXXX" | Boleh disebut, tetapi gunakan ID yang diberikan platform, bukan path file laporan lokal | Simpan ID platform saja |
 | Frasa seperti "as discussed in session", "per Caido replay X", "see notes/foo.md" | Konteks sesi yang tidak dimiliki triager | Hapus |
 
 **Pemindaian pra-pengiriman (wajib):** sebelum menyatakan draf siap-kirim, grep bagian konten-platform untuk: `<!--`, `S\d+`, `C\d{2}`, `findings/`, `primitives/`, `notes/`, `validator-status`, `triager-`, `iter-`. Kecocokan apa pun → potong atau tulis ulang.
 
 ## Steps to Reproduce — jaga penomoran tetap utuh saat langkah membawa kode
 
 Blok kode berpagar yang ditempatkan langsung di bawah langkah bernomor, tanpa penanganan khusus, akan keluar dari list di sebagian besar renderer markdown (GitHub, editor pengiriman Bugcrowd, Console). List kemudian akan ter-reset atau kode terlepas dari langkahnya — triager melihat blok kode mengambang dan "step 4" yang secara visual terbaca seperti "step 1" baru.
 
 **Perbaikan: bungkus blok kode dan penjelasan lanjutannya dalam blockquote (`>`), dimulai tepat setelah baris judul langkah tanpa baris kosong tanpa kutipan di antaranya.** Blockquote menempel ke item list alih-alih keluar darinya, dan dirender sebagai sub-blok yang bersarang secara visual di bawah langkah itu — penomoran selamat di berbagai renderer.
 
 ```markdown
 1. **Account A invites Account B into the organization as ADMIN** (Project Settings > Members > Add new member):
 >
 >```
 >POST /api/trpc/members.create
 >(as Account A)
 >{"json":{"orgId":"ORG_ID","email":"<Account B email>","orgRole":"ADMIN","projectId":"PROJECT_ID","projectRole":null}}
 >```
 >Response: `200`, membership record created with `"orgRole":"ADMIN"`. Account B signs up (or signs in) with the invited email; the pending membership auto-attaches on verification.
 
 2. **Account B creates an LLM connection holding a secret only B ever types:**
 >
 >```
 >POST /api/trpc/llmApiKey.create
 >(as Account B)
 >{"json":{"projectId":"PROJECT_ID","provider":"anthropic","adapter":"anthropic","secretKey":"<B's real provider key>","withDefaultModels":false}}
 >```
 ```
 
 Aturan:
 - Baris judul diakhiri dengan `:` saat blok kode mengikuti.
 - Tepat setelah baris judul datang `>` tunggal — baris kosong *tanpa kutipan* di situ yang memutus list; blockquote harus dimulai tanpa celah.
 - Pagar kode dan setiap baris penjelasan/response setelahnya mempertahankan prefix `>` — tanpa indentasi tambahan yang ditumpuk di atasnya.
 - Tutup langkah dengan baris kosong sungguhan (tanpa `>`) sebelum item bernomor berikutnya dimulai.
 - Langkah tanpa kode — hanya aksi — tetap polos: `N. [action]`, tidak perlu blockquote.
 
 Berlaku di mana pun langkah bernomor membawa kode inline: Steps to Reproduce adalah kasus umum, tetapi perbaikan yang sama berlaku untuk langkah gadget bernomor dalam writeup Chain Overview.
 
 ## Report Template — quick-reference
 
 Template lengkap dengan blok META ada di atas. Bagian yang ditempel ke platform saja:
 
 ```markdown
 ## Vulnerability: [Type]
 **Target:** [URL]
 **Severity:** [P1-P4]
 **CVSS3.1:** [score + vector]
 **Impact:** [one-line]
 
 ### Summary
 ### Expected Behaviour
 ### Actual Behaviour
 ### Steps to Reproduce
 ### Proof of Concept
 ### Impact Assessment
 ### Remediation
 ```
 
 ---
 
 ## Report Template — Chain Bug
 
 Tambahkan bagian ini setelah Summary:
 
 ```markdown
 ## Chain Overview
 This finding is the result of chaining two individually low-severity vulnerabilities:
 
 - **Gadget 1:** [Name] — [Standalone severity P3/P4] — [Brief description]
 - **Gadget 2:** [Name] — [Standalone severity P3/P4] — [Brief description]
 - **Combined impact:** [P1 — Account Takeover / Data Breach / etc.]
 
 Each gadget is documented individually. The chain is the critical finding.
 ```
 
 ---
 
 ## Template Negosiasi Severity
 Gunakan ini saat laporan diturunkan dan Anda ingin mendorong balik sekali:
 
 ```
 Subject: Re: [Report #XXXXX] — Additional impact context
 
 Hi [Triage team],

Thank you for reviewing this report. I'd like to respectfully provide additional
context on the impact.

[One paragraph explaining: specific attack scenario, affected user count, business
impact, why this meets the criteria for the higher severity tier.]

For reference, the CVSS vector I used was [vector], which scores [X.X] due to:
- Attack Vector: Network
- Privileges Required: Low
- User Interaction: None
- Scope: Changed (if applicable)
- Impact: High / High / High

I'm happy to provide additional reproduction steps or clarification if helpful.

Best,
Mudhaxk
```

---

## Kesalahan Umum yang Harus Dihindari
- Jangan mencampur dua bug terpisah menjadi satu laporan
- Jangan mengklaim severity berlebihan tanpa justifikasi spesifik
- Jangan menulis "complete degradation of security" tanpa menjelaskan apa artinya secara konkret
- Jangan membiarkan bagian dampak kabur ("could allow an attacker to...")
- Jangan mengirim tanpa PoC yang berfungsi — POC atau GTFO

## Pre-flight rejection lookback (wajib sebelum mendraf)

Baca tabel `Submitted Findings` di CLAUDE.md target SEBELUM mendraf laporan baru. Catat secara spesifik entri kolom `Status` yang mengatakan:
- `Rejected (X reason)` - apa yang menutup laporan sebelumnya
- `Duplicate of #N` - apa yang sudah diketahui triage
- `Best-practice / OOS` - apa standar program untuk security-vs-best-practice

Contoh dari program nyata:
- airfrance (Zerocopter): ditolak "missing Secure cookie flag", "missing T&C check (legal not security)", "no rate limiting on login" (brute-force OOS), "session fixation without clean reproduction", "ObjectId-prediction framing" (ditandai AI-generated).
- doku (YesWeHack): ditolak masalah RBAC pada dashboard.doku.com (WONTFIX), "IDORs with same impact as known issues" (duplikat).
- mydukaan: program menolak "race conditions bypassing plan limits", "third-party plugin vulns", "unvalidated automated scan findings".

Jika laporan Anda jatuh ke SALAH SATU pola ini -> bingkai ulang ke sudut berbeda atau jangan kirim. Menghemat kerusakan rejection-rate dan niat baik triager.

## Gaya pengiriman per-program

Setiap program memiliki gaya triage. Cocokkan.

| Platform | Catatan gaya |
|---|---|
| Bugcrowd (THG, mathworks, zuora, dll.) | Referensi numerik saja (tanpa header markdown di body pengiriman), taksonomi VRT wajib, CVSS 3.1 dalam bentuk standar, bukti sebagai HAR ekspor Caido atau screenshot. |
| YesWeHack (doku, desjardins, profitwell) | Program NDA memerlukan collaboration ID (bukan nama program) saat berbagi. POC video sangat dianjurkan. Batas 2 laporan terbuka bersamaan pada doku. |
| Zerocopter (airfrance, conceptboard, sdb-groep, nedap) | Hadiah berbasis pengakuan. Kebijakan CVD. Hadiah diterbitkan pada status "resolved". Tier hadiah spesifik per program. |
| Self-hosted (mydukaan, happeo, authorium) | Pengiriman form web / email. POC video sangat dianjurkan. Kontak langsung security@. |
| Apple | Scope layanan saja, $1M iCloud / $250K 2FA / $50K logic-IDOR / $40K stored XSS tier - standar tinggi tetapi hadiah tinggi. **FORMAT KHUSUS APPLE WAJIB — lihat bagian di bawah.** |

## Apple Security Research — Format Laporan Wajib

**KRITIS — form Apple memiliki DUA textarea terpisah (ditemukan 2026-06-22):**

| Field (name attr) | Label | Apa yang ditaruh di sini |
|---|---|---|
| `textarea[name="requirements"]` | "What is required to reproduce this issue?" | Konten 4-bagian penuh yang sama dengan `description` |
| `textarea[name="description"]` | "Detailed description" | Template 4-bagian — **ini field yang menampilkan error validasi jika kosong** |

Keduanya harus diisi. Gunakan fill-form browser penggerak mana pun untuk KEDUA selector (`mcp__playwright-chromium__browser_fill_form`, `mcp__chrome-devtools__fill_form`, atau `mcp__foxhound__fill_form`) — persyaratan dua-textarea bersifat client-side, bukan spesifik browser. Mengisi hanya `requirements` menyebabkan error validasi "Detailed description" merah saat submit (form HTTP mengirim 200 tetapi validasi gagal client-side). Mengisi hanya `description` belum diuji tetapi kemungkinan juga gagal. Isi keduanya dengan konten identik.

Urutan otomasi (contoh — Foxhound; panggilan fill-form yang sama berlaku untuk playwright-chromium/chrome-devtools):
```python
fill_form([
  {"selector": "textarea[name='requirements']", "value": "...4-section content..."},
  {"selector": "textarea[name='description']", "value": "...same 4-section content..."}
])
```

Field `description` Apple mengharapkan **persis struktur 4-bagian ini** dengan heading `#` tunggal. JANGAN menyimpang.

```
# Summary
[2–3 sentences MAX. What the vulnerability is and what an attacker can do with it.
No "could potentially." No AI-style prose. No bullet points here. Plain sentences only.]

# Steps to reproduce
1. [Single action — exact command or UI step]
2. [Next action]
3. [Observed output, with exact HTTP response snippet inline]

# Expected results
[One sentence: what a correctly configured service would do instead.]

# Actual results
[One sentence + the key response/output that proves the bug.]
```

**Aturan keras untuk pengiriman Apple:**
- `#` (single hash) SAJA — jangan pernah `##` atau `###`
- Langkah HARUS bernomor 1. 2. 3. — jangan pernah blok curl mentah tanpa nomor
- Tidak ada bagian ekstra: tidak ada `# Impact`, tidak ada `# Supporting Evidence`, tidak ada `# Fix`, tidak ada `# Severity`
- Tidak ada analisis panjang buatan AI — pedoman Apple secara eksplisit memperingatkan: "Avoid lengthy descriptions generated by AI tools"
- Jaga total panjang di bawah ~300 kata — ringkas mengalahkan komprehensif
- `# Expected results` dan `# Actual results` WAJIB — jangan lewati
- Konteks dampak, severity, dan saran perbaikan masuk DI DALAM `# Summary` atau `# Actual results`, bukan sebagai heading terpisah

**Apa yang membuat laporan DITUTUP (OKAPI — OE1106476768367, ditutup 2026-06-22):**
Apple mengatakan: "does not currently demonstrate a direct security risk to our products or services."
Pelajaran: A/B test data poisoning (masalah integritas data) BUKAN risiko keamanan dalam pandangan Apple. Laporan harus menunjukkan ancaman nyata terhadap keamanan atau privasi PENGGUNA. Framing "could theoretically be abused" ditutup. Rantai ke sesuatu yang konkret atau jangan kirim.

**Contoh format Apple yang benar:**

```
# Summary
fmd.apple.com/SupplierPortal sets a session cookie scoped to Domain=.apple.com on every unauthenticated request. Any attacker who causes a user's browser to load this URL can plant a cookie visible to appleid.apple.com, idmsa.apple.com, developer.apple.com, and all other apple.com subdomains.

# Steps to reproduce
1. Run: curl -sI https://fmd.apple.com/SupplierPortal/
2. Observe Set-Cookie header: spapp=<32-char-hex>; domain=.apple.com; path=/; HttpOnly; Secure
3. The cookie is issued on a 405 response — no login or interaction required.

# Expected results
Session cookies should be scoped to Domain=fmd.apple.com, not Domain=.apple.com.

# Actual results
HTTP/2 405 — Set-Cookie: spapp=9d9b8b395527a91d30af3aef1cbe0092; domain=.apple.com; path=/; HttpOnly; Secure
Cookie is visible to all apple.com subdomains including auth and developer services.
```

---

## Pola framing severity yang MEMBAYAR

Setiap entri mengikuti aturan human-voice di atas (tanpa em-dash, tanpa notasi panah, tanpa pola AI).

### Sourcemap exposure
Bingkai sebagai: "force-multiplier for whitebox auditing of N SPAs across Y sister subdomains". CVSS 5.3 Medium (`AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:N/A:N`). Confidentiality:High diimbangi terhadap exploitable tidak langsung saja. SELALU pimpin laporan dengan TEMUAN KONKRET PERTAMA yang diaktifkan sourcemap (Bearer hardcoded, enum role, route guard) - laporan sourcemap-saja mendapat payout lebih rendah daripada laporan sourcemap-amplified.

### Header IDOR (header kustom tidak divalidasi terhadap JWT)
Bingkai sebagai: "header X adalah sumber kebenaran aplikasi untuk konteks aktif, tetapi server tidak cross-check terhadap klaim JWT Y. Saya mengonfirmasi eksfiltrasi data lintas-tenant massal dengan mengunduh ekspor CSV dari toko korban." P1-class dengan CSV-sebagai-bukti. Kutip CWE-639 + CWE-284.

### 2FA backdoor (TOTP ditambah tanpa step-up)
Bingkai sebagai: "JWT pasca-2FA mana pun (dapat diperoleh via session hijack, OTP bocor, atau malware) dapat menanam secret TOTP yang bertahan melampaui JWT expiry, perubahan password, dan rotasi email-OTP". HIGH severity ($800-$2000 standar industri). Tekankan PERSISTENCE.

### Account-DoS via parallel-login + per-instance LB-leak
Bingkai sebagai: "Bugcrowd VRT 'Server Security Misconfiguration > Account Lockout (Forced)' P3. Rate limit per-IP diterapkan per-backend-instance bocor N kali budget nominal; dikombinasikan dengan enumerasi yang sudah terkonfirmasi, ini DoS deterministik pada akun mana pun dari satu IP". P3 firm.

### Email-existence oracle pada endpoint auth
Bingkai sebagai: "tiga diskriminator berbeda (HTTP status, Content-Length, field body response), tanpa rate limit, tanpa CAPTCHA. Dikombinasikan dengan pola standar `firstname@<target>.com` ini mengenumerasi direktori karyawan penuh dalam beberapa detik." CVSS 5.3 Medium (`AV:N/AC:L/PR:N/UI:N/S:U/C:L/I:N/A:N`).

### Open redirect (hindari framing penolakan mudah)
Jangan kirim sebagai "open redirect" saja. Bingkai sebagai: "phishing-amplification on a legitimate-cert-bearing host. Korban dapat dikirim URL Conceptboard tunggal yang, setelah mereka melakukan login normal, menavigasi mereka lintas-origin ke host penyerang. Halaman penyerang kemudian dapat meng-host UI credential-harvest bergaya identik dengan layar pasca-login yang sah." P3 firm dengan framing chain-amplification.

### Source-disclosure ke pivot vendor
Ketika ekstraksi source mengungkap URL staging vendor (`dev.target-vendor.com`) DAN URL staging itu memiliki bug yang sama DAN debug logging aktif, bingkai sebagai finding terpisah:
1. P5 baseline (pengungkapan informasi URL vendor internal)
2. P4 firm (server-side authz misconfiguration pada endpoint produksi)
3. Catat paparan lingkungan staging sebagai permintaan SCOPE-EXTENSION ke program (klausa vendor-systems-hosting-our-data).

## Gerbang realisme interaksi pengguna (pemeriksaan wajib)

Per aturan tidak dapat ditawar CLAUDE.md. Sebelum mendraf PoC apa pun, audit terhadap checklist ini. Jika PoC memerlukan:
- Beberapa klik spesifik dalam urutan tepat
- Drag-and-drop
- Mengetik ke field yang dikendalikan penyerang
- Menutup peringatan keamanan
- Copy-paste konten penyerang
- Devtools terbuka
- Menonaktifkan fitur keamanan browser
- Rantai "Korban harus mengunjungi situs penyerang DAN mengklik X DAN mengetik Y"

-> Buang atau turunkan. Sebagian besar platform menolak "requires unlikely user interaction" sebagai out-of-scope.

Satu klik pada tautan tampak biasa ATAU terpicu otomatis saat halaman dimuat = realistis. Selain itu membutuhkan pembelaan eksplisit di bagian "User interaction required" laporan.

## Penyertaan ID bukti Caido (wajib)

Per aturan Caido findings CLAUDE.md. Setiap file finding HARUS memiliki entri Caido yang sesuai yang dibuat via `mcp__caido__caido_create_finding`. Jika Caido down saat penemuan, catat ke `.claude/logs/caido-findings-queue.txt` dan proses saat kembali. Triager sering meminta "request ID" atau "session ID" - memiliki provenance Caido terlampir sebelumnya menghemat satu putaran bolak-balik.

## Bukti PoC (wajib)

Per CLAUDE.md, setiap artefak yang membuktikan PoC — screenshot, HAR, JSON request/response, video PoC — WAJIB disimpan sebagai file di workspace target dan dirujuk relatif di laporan, bukan hanya disimpan di disk dengan nama file tanpa verifikasi.

```bash
# simpan artefak di workspace target
mkdir -p targets/<target>/cache/evidence
# rujuk di laporan, mis.:
#   Evidence: cache/evidence/shot-01.png (screenshot), cache/evidence/repro.har
```

Gunakan penamaan konsisten (`<slug>-<nn>.<ext>`) dan sebutkan jenisnya (`screenshot | har | video | json`). Di body laporan, rujuk setiap item dengan path relatif terhadap `targets/<target>/`; jangan pernah menyerahkan bukti sebagai path mesin lokal mentah dan jangan pernah mencatatnya "not uploaded".

## Rantai wajib: report-writer → triager (tanpa pengecualian)

Setelah mendraf laporan apa pun di bawah `reports/unsubmitted/`, Anda WAJIB merantai ke skill `triager` sebelum menyatakan draf siap-kirim. Ini ditegakkan oleh Aturan Tidak Dapat Ditawar di `.claude/CLAUDE.md`. Urutan rantai:

1. **Validator dulu** — jika finding di bawah `findings/` belum tervalidasi, jalankan `validator` (`Read .claude/skills/validator/SKILL.md`) terhadap file finding. Step 0 VRT lookup wajib sebelum klaim severity apa pun. Jika validator menurunkan atau menolak, perbarui finding (dan draf laporan yang sedang dikerjakan) sebelum melanjutkan.

2. **Draf laporan** menggunakan template di skill ini.

3. **Triager Step 0 (gerbang substantif) — jalankan PERTAMA** sebelum pemeriksaan gaya apa pun. Muat skill `triager` (`Read .claude/skills/triager/SKILL.md`) dan jalankan Step 0:
- Siapa korban, berdasarkan nama (label akun)?
- Bahaya konkret apa yang terjadi, teramati di saluran korban?
- Apakah bahaya dieksekusi end-to-end, atau berhenti di celah struktural?
- Apakah endpoint PoC dimiliki target, bukan proxy pihak ketiga?
- Apakah framing "vulnerability" atau "policy/UX recommendation"?

Jika Step 0 gagal (self-service loop, defense-in-depth-tanpa-eksekusi, self-disclosure, policy/UX framing, atau endpoint pihak ketiga) → **NO-GO**. Kegagalan tidak dapat diperbaiki dengan mengedit. Jalankan ulang pengujian atau simpan di rak. JANGAN lanjut ke walkthrough gaya.

4. **Walkthrough gaya triager** — hanya setelah Step 0 lolos. Jalankan pemeriksaan gaya (AI-tells, kepadatan em-dash, CVSS bullet expansion, heading pre-emptive, hedge words, ukuran file, jumlah hedging, dll.). Hasilkan item tindakan `[KEEP]/[FIX]/[CUT]/[FLAG]`.

5. **Terapkan penyesuaian yang ditandai triager** pada draf. Jalankan ulang pemindaian gaya. Iterasi sampai bersih.

6. **Hanya ketika Step 0 dan pemeriksaan gaya keduanya lolos** draf menjadi "siap-kirim". Pindahkan file ke `reports/unsubmitted/` (di mana ia tetap sampai Anda mengonfirmasi pengiriman), lalu pada pengiriman terkonfirmasi, pindahkan ke `reports/submitted/` dan perbarui tabel "Submitted Findings" di CLAUDE.md target.

5/5 N/A pada Ripio (2026-05-07) adalah peristiwa kalibrasi untuk aturan ini. Laporan lolos pemeriksaan gaya tetapi gagal Step 0 saat pengiriman. Step 0 sekarang wajib sebelum draf apa pun dikirim.
