---
name: report-writer
description: GUNAKAN SKILL INI kapan pun menulis laporan bug. Menghasilkan laporan yang ringkas, teknis, siap-submit tanpa hype atau teks hiasan. Gunakan segera ketika temuan terkonfirmasi - tulis laporan saat Anda membangun PoC, bukan setelahnya.
---

# Penulis Laporan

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

Jika ragu, skill validator (`13-validator.md` Step 0) menelusuri proses lookup.

## Prinsip Penulisan
- **Ringkas dan teknis.** Tanpa hiasan, tanpa hype, tanpa cerita.
- **Lalu ini, lalu itu.** Langkah-langkahnya adalah daftar bernomor. Setiap langkah adalah satu aksi.
- **Dampak konkret.** Bukan "ini bisa memungkinkan attacker untuk..." - katakan persis apa yang diizinkannya.
- **Justifikasi severity spesifik.** Faktor CVSS + scope terdampak + skenario serangan.
- **Tulis saat Anda mengeksekusi.** Dokumentasikan PoC saat melakukannya, bukan dari ingatan setelahnya.

## Aturan Suara Manusia (wajib - laporan berbau AI ditolak)

Platform bug bounty menandai laporan yang dihasilkan AI. Setiap laporan HARUS lolos pengecekan suara manusia sebelum disimpan. Terapkan aturan ini tanpa pengecualian.

### Tulis seperti peneliti yang berbicara ke kolega, bukan seperti spec sheet

**Gunakan kontraksi.** Tulis "doesn't", "it's", "you'll", "there's". Jangan pernah menulis "does not", "it is", "there is" dalam prosa mengalir - kekakuan itu adalah tanda AI langsung.

**Variasikan panjang kalimat.** Pendek. Lalu kalimat lebih panjang yang menjelaskan konteksnya sedikit lebih alami. Lalu pendek lagi. AI menulis setiap kalimat dengan panjang dan ritme yang sama - patahkan pola itu dengan sengaja.

**Orang pertama boleh di Summary dan Impact.** "I found that...", "The backend doesn't check...", "When I swapped the loadout ID..." terbaca sebagai manusia. Hindari di langkah PoC (itu harus imperatif: "Send the following request"), tetapi gunakan bebas di bagian prosa.

**Tulis hasil uji negatif sebagai kalimat, bukan daftar.** Jangan pernah:
```
Negative controls (each independently verified): random LID → 404; no auth → 401; victim_OID → 401
```
Sebaliknya: "I confirmed random LIDs return 404, unauthenticated requests get 401, and swapping only the OID is also rejected - the only missing check is the owner linkage on the loadout lookup itself."

### Karakter terlarang (tidak boleh - ganti setiap instance)

| Karakter | Ganti dengan |
|---|---|
| `—` (em dash) | `-` (tanda hubung biasa) |
| `→` (panah) | `->` |

Karakter Unicode ini adalah sinyal AI yang kuat. Gunakan hanya tanda baca ASCII di laporan.

### Frasa dan pola terlarang (tidak boleh - ganti setiap instance)

| Pola AI | Ganti dengan |
|---|---|
| `Negative controls (each independently verified):` | Satu kalimat alami yang menjelaskan apa yang Anda konfirmasi |
| Notasi panah `X → Y` untuk hasil pengujian | Tulis lengkap: "X returns Y" |
| `Bidirectional` sebagai properti standalone | "Works both ways - attacker can read victim and victim can read attacker" |
| `server-stripped` | "the server ignores those fields" |
| `independently verified` | "I confirmed" |
| `extended-body probe` | "I tried sending extra fields" |
| `broken handler family` | "the handler" atau "this endpoint" |
| `Additionally,` untuk memulai kalimat | Cukup mulai kalimat baru |
| `The realistic attack chain requires...` | "To pull this off, the attacker needs..." |
| `OOB leaks` | "leaked through support tickets, screenshots, etc." |
| `The exposed write surface is` | "The only thing you can actually change is" |
| `X; only Y reach the broken handler` | "X returns 405. Only GET, PUT, and DELETE work here." |
| `(each independently verified)` | hapus atau katakan "I tested each of these" |
| Baris header metadata padat (`Reporter: X · Y · Z · CWE-XXX · Caido findings N`) | Jangan tulis ini sama sekali |

### Bagian Impact - tulis sebagai paragraf, bukan daftar spec

Buruk (AI):
```
1. **Information disclosure:** Attacker obtains victim OID, TID, and TeamName.
2. **Data integrity:** Attacker can rename victim's loadout persistently.
3. **Regulatory:** GDPR implications for B2B tenant data.
```

Baik (manusia):
```
The read side leaks the victim's OID, TID, and TeamName - labels that reveal their deployment topology and naming conventions. The write side is worse: an attacker can rename a victim's loadout and the change sticks in their dashboard. On a platform where naming distinguishes production from staging, that's real operational damage. If the attacker got hold of a single LID (UUID, not something you can brute-force, but definitely leakable via support screenshots or telemetry) they can enumerate everything else about that tenant without ever joining their org.
```

Anda dapat menggunakan bullet untuk daftar impact tetapi tulis masing-masing sebagai kalimat normal, bukan baris spec dengan header kata benda tebal.

### Langkah PoC - imperatif tetapi manusiawi

Langkah harus berupa instruksi langsung, bukan blok data-dump. Setiap langkah: satu kalimat yang mengatakan apa yang Anda lakukan, blok HTTP, lalu satu kalimat tentang apa yang dibuktikan response. Jangan menambahkan metode alternatif dalam tanda kurung di tengah langkah - pilih satu pendekatan dan komit. Jika ada gotcha yang perlu diketahui triager, tambahkan sebagai baris "Note:" polos, bukan tanda kurung 600 karakter.

### Remediation - bahasa Inggris polos dulu, kode opsional

Manusia menulis remediation sebagai kalimat jelas sebelum kode apa pun: "Add the same ownership check the team and deployment handlers already use - after looking up the loadout by LID, verify its OID and TID match the URL's OID and TID and return 404 if they don't." Blok kode adalah bonus, bukan keharusan. Jangan pernah memimpin dengan blok kode.
- **Laporan berdiri sendiri.** Jangan pernah menulis `Caido req XXXXX` (atau ID pelacakan internal apa pun) di dalam laporan. Triager tidak memiliki akses ke instance Caido Anda - tempel **request dan response HTTP mentah lengkap** sebagai gantinya. ID request Caido hanya boleh di `findings/`, `primitives/`, `notes/`, dan `cache/techniques/`.
- **CVSS 3.1 hanya di frontmatter.** Taruh vektor dan skor di field `cvss:` di atas - JANGAN tambahkan bagian `## CVSS 3.1` di body laporan. Triager membaca frontmatter; tabel CVSS di tengah laporan adalah noise. Tidak ada laporan yang dikirim tanpa CVSS di frontmatter.

- **Panduan faktor CVSS - terapkan ini setiap kali, jangan menebak:**

**AV - Attack Vector**
- `N` Network: dapat dieksploitasi lewat internet (kebanyakan bug web)
- `A` Adjacent: membutuhkan jaringan/VLAN yang sama
- `L` Local: membutuhkan akses lokal atau login ke OS
- `P` Physical: membutuhkan akses perangkat fisik

**AC - Attack Complexity**
- `L` Low: attacker dapat mengeksekusi dengan andal tanpa persiapan khusus - cukup kirim request
- `H` High: attacker perlu melakukan sesuatu ekstra sebelum serangan berhasil - mis. mendapatkan ID yang tidak dapat ditebak (UUID) via cara OOB, memenangkan jendela race, atau bergantung pada konfigurasi spesifik yang di-set

**PR - Privileges Required** ← baca ini dengan hati-hati
- `N` None: tidak perlu akun sama sekali - attacker tanpa autentikasi dapat memicunya
- `L` Low: attacker hanya butuh akun dasar tanpa hak istimewa (user reguler, signup tier gratis) - termasuk bug lintas-tenant di mana attacker menggunakan akun low-priv mereka sendiri untuk memengaruhi org lain. Hak istimewa diukur dari apa yang dibawa attacker, bukan apa yang mereka targetkan.
- `H` High: attacker harus sudah memegang hak istimewa tinggi (admin, org owner, role staf) sebelum serangan mungkin

**UI - User Interaction**
- `N` None: tidak ada aksi dari pengguna lain yang diperlukan - attacker memicunya sendiri
- `R` Required: korban harus melakukan sesuatu (klik tautan, lihat halaman, login) agar serangan mendarat

**S - Scope**
- `U` Unchanged: serangan tetap dalam batas keamanan yang sama (akun sama, tenant sama)
- `C` Changed: serangan melintasi batas keamanan dan memengaruhi resource yang attacker tidak berwenang atasnya - lintas-tenant, lintas-org, atau dampak pada sistem pihak ketiga. Gunakan `C` untuk IDOR apa pun yang membaca atau menulis data pengguna/org lain.

**C / I / A - Impact**
- `N` None: tidak ada dampak pada dimensi itu
- `L` Low: akses parsial atau terbatas - mis. baca metadata non-sensitif, perubahan data minor
- `H` High: kehilangan penuh - membaca data sensitif (kredensial, PII, catatan keuangan, kunci tenant yang digunakan sebagai faktor auth) atau membuat modifikasi persisten yang tidak dapat diatribusikan kembali ke attacker

**Kesalahan umum yang harus dihindari:**
- Jangan set `PR:N` untuk bug lintas-tenant hanya karena attacker tidak butuh hak istimewa org korban - yang penting adalah apa yang mereka butuhkan dalam konteks mereka sendiri. Jika mereka butuh akun sendiri → `PR:L`.
- Jangan set `AC:L` ketika attacker harus terlebih dahulu mendapatkan ID yang tidak dapat ditebak (UUID, token) via cara OOB - persiapan itu membuatnya `AC:H`.
- Jangan set `S:U` untuk IDOR - jika attacker membaca atau menulis data pengguna atau org lain, scope telah berubah. Gunakan `S:C`.
- Jangan default ke `C:L/I:L` - jika data yang terekspos digunakan sebagai faktor auth di tempat lain, atau write-nya persisten dan tidak diatribusikan, ini `H`.
- **Inline vs attachment - pilih berdasarkan ukuran.** Triager membuka laporan dulu, attachment kedua. Jaga evidence inline ketika cukup kecil untuk dibaca dalam satu scroll; lampirkan ketika tidak.

| Konten | Inline (blok kode markdown) | Attachment |
|---------|------------------------------|-----------|
| Body request / response HTTP | ≤ 50 baris / ~3 KB | > 50 baris / > 3 KB |
| JSON | ≤ 80 baris | > 80 baris (gzip → file `.json`) |
| Source JS / payload terdekode | ≤ 30 baris excerpt relevan | file penuh |
| Gambar / video / biner | tidak pernah inline | selalu lampirkan |
| File korban yang diunduh | tidak pernah inline | selalu lampirkan |
| HAR penuh / ekspor Caido | tidak pernah inline | selalu lampirkan |

- **Lokasi penyimpanan attachment.** Semua attachment ada di bawah
`targets/<slug>/reports/attachments/`. Buat direktori jika belum ada.
Gunakan layout datar - satu nama file per attachment, tanpa subfolder per-laporan.
Nama file deskriptif, huruf kecil, dipisah tanda hubung, tanpa spasi (mis.
`victim-kyb-photo.png`, `step2-full-response.json`,
`decoded-jwt-attacker.txt`).

- **Laporan tidak boleh mengungkap path lokal.** Jangan menulis path disk apa pun,
lokasi direktori, lokasi repo, nama mesin, atau petunjuk "temukan ini di `cache/`"
di dalam body laporan. Triager hanya melihat:
- baris placeholder `[See attachment: <filename>]`, dan
- tabel `## Attachments` di akhir (kolom filename + deskripsi saja - tanpa kolom path).

Pemetaan dari filename → path disk dicetak ke chat sebagai Attachment Manifest
setelah menyimpan - untuk pengguna saja, tidak pernah di dalam file laporan.

- **Sanitasi attachment sebelum menyimpan.** Setiap attachment harus ditinjau
untuk konten yang tidak diperlukan untuk reproduksi. Hapus:
- Info pribadi nyata (nama asli, email asli, telepon asli, alamat, detail pembayaran) - ganti dengan ekuivalen akun uji atau `REDACTED`.
- Token / cookie / JWT milik akun produksi nyata pengguna - ganti dengan token akun uji atau `REDACTED`.
- Trafik tak terkait di ekspor HAR / Caido (filter hanya request yang membuktikan bug).
- ID pelacakan internal (ID request Caido, nama sesi internal).

Simpan - karena diperlukan untuk repro:
- JWT / cookie / kode OTP akun uji yang ditangkap terhadap infra `@security.mudhaxkservices.com` (ini sekali pakai).
- Body / parameter request persis yang memicu bug.
- Field response yang membuktikan dampak (URL CDN file korban, entri audit log, dll.).

- **Penanganan kredensial untuk reproduksi.**
- **Triager dapat membuat akun sendiri** (program mengizinkan self-registration, tidak ada langkah manual yang diblokir captcha) → tulis "Register two test accounts: `attacker@<your-domain>` and `victim@<your-domain>`. The PoC uses Account A (attacker) JWT against Account B (victim) photo proof ID." Jangan sertakan kredensial Anda sendiri.
- **Triager tidak dapat mereproduksi tanpa kredensial spesifik** (signup diblokir CAPTCHA, KYB pra-disetujui diperlukan, dll.) → sertakan email + password akun uji verbatim di laporan, dengan catatan: "Test accounts were created for this report and are dedicated to the program. Please rotate the password after triage." Gunakan akun terkendali `@security.mudhaxkservices.com`; jangan pernah kredensial pribadi.

Default ke wording "create your own". Sertakan kredensial hanya ketika reproduksi benar-benar tidak dapat dilanjutkan tanpa milik Anda.

- **Setelah menyimpan laporan, cetak Attachment Manifest** ke chat:
filename → path disk-nya di bawah `targets/<slug>/reports/attachments/` → satu baris "apa yang dibuktikannya". Anda mengumpulkan file itu secara manual dan melampirkannya di platform saat submit.

---

## Tabel Keputusan Severity

Gunakan ini **sebelum** menetapkan severity apa pun. Jika severity yang Anda tetapkan berbeda lebih dari satu tier, jalankan `13-validator.md` dulu.

| Kelas bug | Kondisi | Severity |
|-----------|-----------|---------|
| ATO (account takeover) | Pengguna mana pun → pengguna mana pun, tanpa interaksi korban | P1 |
| ATO | Membutuhkan korban klik / login | P2 |
| IDOR - write | Modifikasi/hapus data pengguna mana pun | P1–P2 (tergantung sensitivitas data) |
| IDOR - read | PII, kredensial, data keuangan pengguna mana pun | P2 |
| IDOR - read | Data non-sensitif pengguna mana pun | P3 |
| Privilege escalation | Pengguna mana pun → akses admin/root | P1 |
| Privilege escalation | Kenaikan role dalam tier hak istimewa yang sama | P2–P3 |
| SQLi | Auth bypass / dump kredensial / OS RCE | P1 |
| SQLi | Blind dengan ekstraksi data terkonfirmasi | P2 |
| SSRF | Metadata cloud terkonfirmasi (kredensial AWS IAM diambil) | P1 |
| SSRF | Layanan admin internal atau DB dapat diakses | P1–P2 |
| SSRF | Blind OOB saja, tanpa eskalasi | P2 |
| XSS - stored | Menyala di panel admin atau lintas semua pengguna | P1–P2 |
| XSS - stored | Menyala untuk pengguna korban saja | P2 |
| XSS - reflected | Membutuhkan phishing, tanpa chain | P3 |
| XSS - self | Hanya memengaruhi sesi attacker sendiri | P4 / Invalid |
| Open redirect | Chain ke pencurian kode OAuth atau ATO | P2 |
| Open redirect | Tidak ada chain layak yang teridentifikasi | P4 |
| CSRF | Cookie auth tidak terlindungi, aksi sensitif terdampak | P3 |
| CMDi | Eksekusi perintah OS terkonfirmasi | P1 |
| XXE | Pembacaan file kredensial / kunci SSH / metadata cloud | P1 |
| XXE | Blind OOB terkonfirmasi, tanpa pembacaan kredensial | P2 |
| File upload | Web shell tereksekusi (RCE terkonfirmasi) | P1 |
| File upload | Stored XSS via SVG, tanpa jalur RCE | P2–P3 |
| File upload | Upload diterima tetapi tanpa eksekusi atau jalur serangan | P3 |
| Info disclosure | Kunci privat, kredensial DB, token cloud | P2 |
| Info disclosure | Stack trace, versi framework saja | P4 |
| State corruption | Akun permanen tidak dapat diakses / hancur | P1 |
| Race condition | Transaksi duplikat / dampak keuangan | P1–P2 |

---

## Template Laporan - Bug Standar

**Aturan panjang. Triager tidak membaca prosa; mereka mereproduksi PoC dan mengecek dampaknya. Bersikap kejam tentang keringkasan di semua hal kecuali Langkah untuk Reproduksi.**

- **Summary**: 1-2 kalimat. Satu kalimat lebih baik. Apa bug-nya, apa yang diizinkan untuk dilakukan attacker. Potong sisanya.
- **Vulnerability Details**: maks 1-2 paragraf pendek, atau hilangkan sepenuhnya jika Langkah membuat bug jelas dengan sendirinya. Tanpa esai latar belakang, tanpa kuliah taksonomi, tanpa framing "ini penting karena".
- **Steps to Reproduce**: detail penuh. Ini satu-satunya bagian di mana panjang dibenarkan. Langkah bernomor + blok req/resp HTTP + interpretasi satu baris per langkah. Triager menghabiskan 80%+ waktu mereka di sini.
- **Impact**: 1-2 kalimat. Konkret - apa yang sebenarnya didapat attacker. Tanpa "could potentially", tanpa spekulasi chain, tanpa justifikasi severity (CVSS di atas mencakup itu).
- **Recommended Fix**: 1 kalimat lebih disukai, maks 2. Sebut pengecekan, sebut response kegagalan. Tanpa esai remediation multi-paragraf.

Jika sebuah bagian mulai tumbuh melewati batas ini, potong. Triager sedang membaca puluhan laporan berturut-turut.

````markdown
---
title: [Bug class] - [Specific endpoint or behavior, one line]
endpoint: [METHOD /path]  (or pipe-list if multiple)
host: [hostname]
bug_class: [idor / business_logic / auth_bypass / privesc / xss / sqli / ssrf / state_corruption / etc]
severity_estimate: [LOW / MEDIUM / HIGH / CRITICAL]
cvss: "X.X [LOW/MEDIUM/HIGH/CRITICAL] - AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:L/A:N"
asset_value: [Low / Medium / High]
reward_estimate: [$XXX]
status: [CONFIRMED - PoC COMPLETE / READY TO SUBMIT / SUBMITTED]
---

## CVSS 3.1

`AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:L/A:N` - **X.X [LOW / MEDIUM / HIGH / CRITICAL]**

- Attack Vector: [Network / Adjacent / Local / Physical]
- Attack Complexity: [Low / High]
- Privileges Required: [None / Low / High]
- User Interaction: [None / Required]
- Scope: [Unchanged / Changed]
- Confidentiality Impact: [None / Low / High]
- Integrity Impact: [None / Low / High]
- Availability Impact: [None / Low / High]

## Summary

[1-2 sentences MAX. What the bug is and what an attacker can do with it. If it doesn't fit in one sentence, you're over-explaining.]

## Vulnerability Details

[Optional. Include only when the Steps don't make the root cause self-evident. 1-2 short paragraphs. Code excerpt or response-shape hint if essential. No background, no taxonomy.]

## Steps to Reproduce

**Setup:**
[2-4 bullet lines only. What accounts are needed, where to register, which IDs to grab.]

- Register two accounts at `<URL>` - call them attacker and victim.
- From each account, capture: [list the IDs needed].

**Steps:**

Render every request and every response as a SEPARATE fenced block, tagged to match its content: ` ```http ` for a raw HTTP request/response, ` ```json ` for a JSON body or response, ` ```bash ` for a shell/curl command, ` ```text ` for plain output or a stored value. Open every block with its language fence, ALWAYS close it with a matching ` ``` `, never combine request and response in one block, and leave exactly ONE blank line before and after each block so the request, the response, and the prose are each visually separated. The status line goes inside the response block (`HTTP/1.1 <status>`), not as a separate `Response:` line. Follow each response block with one line on what it proves.

1. **[One line: what this step does.]**

```http
GET /path HTTP/1.1
Host: target
Authorization: Bearer [REDACTED]
```

```http
HTTP/1.1 200 OK
{trimmed response — only the lines that prove the bug}
```

[One line: what this proves.]

2. [Same shape: one line, request block, blank line, response block, blank line, one-line interpretation.]

3. [Repeat. Last step should be the smoking gun.]

## Impact

[1-2 sentences. What the attacker actually gets / what the victim loses. Concrete. No abstract risk language.]

## Evidence

| Evidence | What it proves |
|---|---|
| `[See attachment: <filename>]` | one-line claim |
| Inline Steps N, M | one-line claim |

## Recommended Fix

[1 sentence preferred, 2 max. Name the check, name the failure response.]

## Attachments

| File | Description |
|------|-------------|
| `victim-kyb-photo.png` | Downloaded victim KYB document - proves cross-account file read |
| `step2-full-response.json` | Full HTTP response from Step 2 (truncated inline above) |
````

---

## Bagian Opsional

Tambahkan ini setelah **Recommended Fix** ketika relevan. Jaga tetap pendek - ini konteks untuk triase, bukan konten laporan inti.

### Qualification Assessment

Sertakan ketika ada risiko non-trivial program menolak laporan di bawah daftar non-qualifying mereka. Wajib ketika `qualification_risk: MEDIUM` atau `HIGH` di frontmatter.

```markdown
## Qualification Assessment

**Strong argument:** [Why this IS in scope - frame it against the closest
non-qualifying clause. E.g. "This is audit log forgery, not just info
disclosure. It directly undermines monitoring."]

**Risk of rejection:** [Quote the specific non-qualifying clause that could
be used against the report. Acknowledge the framing risk honestly.]

**Recommendation:** Submit with emphasis on:
1. [Strongest framing point]
2. [Concrete attack scenario]
3. [Pair with another finding if chain potential exists]
```

### Reward Estimate

Untuk program dengan tabel tier eksplisit (DOKU, Bugcrowd VRT, dll.):

```markdown
## Reward Estimate

Asset: [host] → [tier]
Severity: [LOW/MEDIUM/HIGH/CRITICAL] → **$XXX**
```

### Chain Potential

Ketika temuan ini dapat di-chain dengan bug lain (terkonfirmasi atau hipotetis):

```markdown
## Chain Potential

If [other finding / hypothetical primitive] also exists, an attacker could:
1. [Step using this bug]
2. [Step using the chain partner]
3. [Combined impact - typically one severity tier higher]

[Note any next-step test that would confirm the chain.]
```

---

## Template Laporan - Bug Chain

Ketika laporan itu sendiri ADALAH chain (dua gadget terkonfirmasi menghasilkan satu temuan kritis), tambahkan blok ini setelah bagian Summary:

```markdown
## Chain Overview

This finding is the result of chaining two individually lower-severity
vulnerabilities:

- **Gadget 1:** [Name] - [Standalone severity] - [Brief description]
- **Gadget 2:** [Name] - [Standalone severity] - [Brief description]
- **Combined impact:** [P1 - Account Takeover / Data Breach / etc.]

Each gadget is documented in its own `findings/` file. This report covers
the chained exploitation; the standalone gadgets are referenced for context.
```

---

## Template Negosiasi Severity
Gunakan ini ketika laporan diturunkan dan Anda ingin mendorong balik sekali:

```
Subject: Re: [Report #XXXXX] - Additional impact context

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
- Jangan overclaim severity tanpa justifikasi spesifik
- Jangan menulis "complete degradation of security" tanpa menjelaskan artinya secara konkret
- Jangan biarkan bagian impact kabur ("could allow an attacker to...")
- Jangan submit tanpa PoC yang berfungsi

## Lookback penolakan pra-terbang (wajib)
Baca tabel `Submitted Findings` di CLAUDE.md target SEBELUM menyusun draf. Catat kolom `Status` untuk pola yang ditolak spesifik program ini (mis. airfrance: "missing Secure cookie flag" / "no rate limit" ditutup sebagai best-practice; doku: "RBAC on dashboard.doku.com" adalah WONTFIX). Jika draf Anda jatuh ke pola yang ditolak APA PUN → reframe atau jangan submit.

## Pola framing severity berhasil-tinggi
- **Sourcemap exposure** → CVSS 5.3 Medium, memimpin dengan FIRST FINDING diaktifkan, jangan pernah sourcemap-saja
- **Header IDOR** → kelas-P1 dengan CSV-export-sebagai-evidence, kutip CWE-639+CWE-284
- **2FA backdoor (tanpa step-up)** → HIGH ($800-$2000), tekankan PERSISTENCE bertahan melewati rotasi JWT/password/OTP
- **Account-DoS parallel-login** → P3 Bugcrowd VRT "Account Lockout (Forced)", catat per-instance LB-leak
- **Email-existence oracle** → CVSS 5.3, kutip tiga diskriminator + pola email karyawan
- **Open-redirect** → bingkai sebagai phishing-amplification pada host bersertifikat sah, JANGAN pernah "open redirect" polos

## Gerbang realisme interaksi pengguna (wajib)
Buang PoC jika membutuhkan urutan multi-klik, drag-drop, mengetik ke field yang dikendalikan attacker, menutup peringatan, copy-paste, devtools terbuka, menonaktifkan keamanan browser. Satu klik pada URL wajar ATAU terpicu otomatis saat page-load = realistis. Per aturan non-negotiable CLAUDE.md.

## Evidence Caido (wajib)
Setiap file finding HARUS memiliki entri Caido yang sesuai via `mcp__caido__caido_create_finding`. Jika Caido mati saat find-time → catat ke `.claude/logs/caido-findings-queue.txt`, proses saat kembali. - POC or GTFO
