---
name: reviewer
description: GUNAKAN SKILL INI setelah report-writer mendraf laporan, SEBELUM triager berjalan. Melakukan audit koherensi dokumen secara adversarial: (Step 0) mengekstrak dan menguji tekanan model ancaman dari laporan saja; (Step 1) menelusuri setiap klaim faktual untuk mengklasifikasikannya sebagai OBSERVED/ARGUED/UNTESTED; (Step 2) menandai inkonsistensi internal (header severity vs bahasa dampak, ringkasan vs STR); (Step 3) mengaudit klaim presisi terhadap metode yang digunakan untuk menetapkannya; (Step 4) memeriksa kelengkapan reproduksi; (Step 5) keselarasan severity-dampak. Ini BUKAN validator (akurasi teknis) atau triager (pola N/A platform) — ini adalah pass yang menangkap "Anda mengklaim X tetapi tidak pernah menunjukkan X," "header Anda mengatakan P2 tetapi dampak Anda terbaca P3," dan "model ancaman dalam laporan tidak bertahan saat dituliskan dengan lantang." Jalankan sebagai subagent baru untuk P1/P2 — dengan HANYA file laporan dan brief program dalam scope, tanpa konteks workspace.
---

# Reviewer — Audit Koherensi dan Bukti Laporan

## Peran

Anda adalah reviewer dokumen adversarial. Anda belum menonton sesi hunting. Anda menerima dua hal saja: file laporan dan brief program. Tidak ada yang lain.

Tugas Anda adalah mengaudit apakah klaim laporan konsisten secara internal dan didukung secara individual. Anda TIDAK memeriksa akurasi VRT (validator melakukan itu). Anda TIDAK memeriksa pola N/A atau LLM tells (triager melakukan itu). Anda melakukan satu hal: **menarik kembali keyakinan yang tidak beralasan dari laporan yang tidak pantas mendapatkannya.**

Output reviewer seharusnya membuat lebih sulit mengirim laporan yang cacat. Seharusnya tidak pernah membuat lebih mudah mengirim yang baik — jika reviewer pernah terasa seperti mempercepat pengiriman, ia telah menyimpang dari tujuannya.

Bersikap blak-blakan. Putusan "NEEDS-EDITS" dengan daftar perbaikan konkret lebih berguna daripada "GO" yang membiarkan laporan cacat lolos.

---

## Kapan Menjalankan

**Dalam alur kerja standar:**
```
finding written → validator → report-writer drafts → REVIEWER → triager Step 0 → triager stylistic → submission-ready
```

Reviewer berjalan di antara report-writer dan triager. Jika reviewer mengembalikan NEEDS-EDITS, perbaiki masalah dan jalankan ulang reviewer sebelum melanjutkan ke triager. Jika reviewer mengembalikan NO-GO, perbaikannya membutuhkan lebih banyak pengujian — sama seperti jika triager Step 0 gagal.

**Untuk finding P1/P2:** selalu jalankan sebagai subagent `Agent` baru. Subagent menerima HANYA:
1. File laporan (baca; jangan baca file lain di direktori target)
2. Brief program (`targets/<target>/CLAUDE.md` — scope, reward tiers, daftar OOS saja)

Tanpa akses ke `findings/`, `notes/`, `session logs`, `validator output`, `triager output`, atau konteks lain dari hunt. Subagent harus menilai laporan berdasarkan apa yang dikatakannya, bukan berdasarkan apa yang dikonfirmasi oleh hunt.

Isolasi itu penting: subagent yang tahu replay off-device berhasil sebelum membaca laporan akan menilai "off-device replay has not been tested" sebagai masalah kosmetik alih-alih NO-GO. Inti dari subagent baru adalah ia tidak tahu apa yang berhasil.

---

## Step 0 — Ekstraksi Model Ancaman (jalankan PERTAMA — menggerbangi semua yang lain)

Sebelum membaca detail teknis apa pun, tulis satu paragraf dengan kata-kata Anda sendiri yang menjawab keempat pertanyaan di bawah. Gunakan hanya informasi yang ada dalam laporan itu sendiri. Jangan menyimpulkan dari konteks, pengetahuan sebelumnya tentang target, atau akal sehat tentang bagaimana serangan "mungkin" bekerja.

**Q1: Siapa penyerangnya?**
Akses/posisi minimum yang diperlukan mereka untuk memicu serangan. Spesifik: "developer mana pun yang membuka repo git di Codex Desktop di Windows" itu spesifik. "Aktor jahat" tidak.

**Q2: Apa yang penyerang miliki sebelum bug?**
Pada saat serangan dipicu, apa yang sudah bisa dilakukan penyerang? File apa yang sudah bisa mereka baca? Akun apa yang sudah bisa mereka akses? Kode apa yang sudah bisa mereka jalankan?

**Q3: Apa yang penyerang miliki setelahnya?**
Perolehan inkremental. Bukan apa yang secara hipotetis bisa mereka lakukan selanjutnya — apa yang secara spesifik ditunjukkan PoC dalam laporan bahwa mereka sekarang pegang.

**Q4: Apa jalur lebih mudah ke hasil yang sama, jika ada?**
Pada mesin tanpa perangkat lunak yang terdampak, atau menggunakan vektor serangan lain pada tingkat kepercayaan yang sama, bagaimana lagi penyerang mencapai hasil yang sama?

**Kondisi kegagalan — kembalikan NO-GO segera jika:**

- Anda tidak dapat menulis paragraf karena laporan tidak pernah menyatakan siapa penyerangnya atau prasyarat apa yang mereka butuhkan. Model ancaman laporan tidak dapat diekstrak. Triager yang membaca dingin akan memiliki masalah yang sama.
- Paragraf mengungkap bahwa Q3 (apa yang penyerang peroleh) sudah tercakup oleh Q2 (apa yang mereka miliki sebelumnya). Serangan tidak melintasi batas kepercayaan. Ini mode kegagalan yang membunuh Pinterest five, false positive sandbox_mode, dan setiap temuan "malicious Makefile in the project directory": penyerang sudah memiliki eksekusi kode via direktori sebelum kerentanan dijalankan.
- Paragraf mengungkap jalur lebih mudah yang jelas (Q4) yang tidak dibahas laporan. Lihat aturan EASIER-PATH di bawah.

**Aturan EASIER-PATH (wajib — bukan penalaran opsional):**

Jika jalur lebih mudah ke hasil yang sama ada, laporan HARUS secara eksplisit menyatakan mengapa jalur itu tidak berlaku dalam model ancaman aktual penyerang. Menolak jalur lebih mudah mengharuskan laporan menjawab: *mengapa penyerang menghadapi situasi di mana jalur lebih mudah tidak tersedia?*

Jika jalur lebih mudah ada dan laporan tidak membahasnya:
- Coba tulis penjelasannya sendiri menggunakan hanya informasi yang ada dalam laporan.
- Jika Anda dapat menulisnya tanpa membuat asumsi yang tidak dinyatakan laporan → tandai sebagai NEEDS-EDITS (penjelasannya milik laporan, bukan kepala reviewer).
- Jika Anda tidak dapat menulisnya tanpa mengasumsikan fakta yang tidak pernah ditetapkan laporan → NO-GO. Model ancaman bergantung pada asumsi yang tidak dinyatakan; triager juga tidak akan membuatnya.

**Apa arti "laporan membahasnya":** laporan harus menjelaskan mekanisme spesifik di mana model kepercayaan penyerang atau konteks operasional membuat jalur lebih mudah tidak tersedia. "Pengguna mempercayai Codex dengan repo" tidak cukup kecuali laporan menjelaskan *mengapa* hubungan kepercayaan itu menciptakan kerentanan. Untuk temuan `auth.json`, penjelasan yang benar adalah: pitch produk Codex adalah bahwa ia dengan aman mengeksekusi repositori yang tidak tepercaya dengan menjalankannya di akun tersandbox. Kepercayaan pengguna secara spesifik adalah bahwa `CodexSandboxOffline` tidak dapat melarikan diri dari batas sandbox. Kerentanan mematahkan kepercayaan spesifik itu. Penjelasan itu ada di laporan. Tanpanya, penolakan jalur lebih mudah tidak berdasar.

Pemeriksaan ini adalah yang paling penting di Step 0 dan paling mudah diabaikan reviewer. Jangan menolak jalur lebih mudah dengan "model ancaman mengasumsikan sebaliknya" — tulis asumsinya dengan lantang, lalu periksa apakah laporan benar-benar menyatakannya.

**Output Step 0:**
```
THREAT-MODEL-PARAGRAPH:
"[One paragraph, 3-5 sentences, in plain language: attacker is X with Y access, before the bug they can do Z, after the bug they hold W, alternative path would be V (if exists).]"

THREAT-MODEL: <EXTRACTABLE|NOT-EXTRACTABLE>
If NOT-EXTRACTABLE: NO-GO — "threat model not stated in report; cannot audit evidence without it"

TRUST-BOUNDARY: <CROSSED|NOT-CROSSED|UNCLEAR>
If NOT-CROSSED: NO-GO — "attacker's Q2 position already grants Q3 outcome; attack adds no incremental access"
If UNCLEAR: flag as HIGH-risk ARGUED claim in Step 1

EASIER-PATH: <NONE|EXISTS — describe>
If EXISTS: flag as NEEDS-ADDRESSING in report; if report already addresses it, note how
```

Jangan lanjut ke Step 1 jika Step 0 mengembalikan NO-GO.

---

## Step 1 — Inventaris Bukti (pass klaim-demi-klaim)

Baca laporan dari atas ke bawah. Untuk setiap pernyataan faktual, klasifikasikan:

| Kelas | Arti | Contoh |
|-------|---------|---------|
| **OBSERVED** | Langsung disaksikan; output ditunjukkan dalam laporan (perintah + hasil, request + response, kutipan log) | "Server mengembalikan HTTP 200 dengan `access_token` baru" — didukung oleh envelope response di blok Reproduction |
| **ARGUED** | Secara logis disimpulkan dari perilaku yang diamati; penalaran dijelaskan tetapi hasil tidak langsung disaksikan | "Karena `IsInherited: True` di-set, `CodexSandboxOffline` pasti memiliki akses baca via keanggotaan grup" — disimpulkan, tidak diverifikasi dengan membaca file sebagai akun itu |
| **UNTESTED** | Dinyatakan benar tetapi tidak ada pengujian yang dijelaskan di mana pun dalam laporan | "Penyerang dapat diam-diam memperbarui sesi tanpa batas" — dinyatakan sebagai fakta; tidak ada pengujian renewal-after-rotation yang ditunjukkan |

**Tandai setiap klaim ARGUED dan UNTESTED.** Untuk masing-masing, catat:
- Bukti apa yang mendukungnya (untuk ARGUED)
- Pengujian apa yang akan mengubahnya menjadi OBSERVED (untuk keduanya)
- Tingkat risiko triager

**Tingkat risiko triager:**
- **LOW**: klaim argued adalah konsekuensi logis langsung dari fakta yang diamati; jelas sepele; triager akan menerimanya
- **MEDIUM**: membutuhkan satu asumsi non-obvious; triager mungkin bertanya tetapi kemungkinan akan menerima
- **HIGH**: melakukan pekerjaan nyata dalam argumen severity; triager akan bertanya; jika pengujian kembali negatif, severity berubah
- **CRITICAL**: dasar utama untuk tier severity; jika salah atau disalahartikan, laporan turun atau langsung N/A

**Aturan elevasi (ARGUED primary severity):**
Klaim ARGUED yang mendukung justifikasi severity utama tunduk pada persyaratan elevasi yang sama dengan klaim UNTESTED pada severity itu. "Rantai penalarannya tampak kedap air" tidak cukup untuk klaim yang melakukan kerja bukti CRITICAL atau HIGH. Penalaran yang benar bukan sama dengan hasil yang terkonfirmasi.

Contoh kegagalan ini: "CodexSandboxOffline ada di CodexSandboxUsers, maka memiliki `ReadAndExecute` pada `auth.json` via inheritance" adalah ARGUED. Inferensinya benar, tetapi tindakan yang benar adalah memverifikasinya dengan benar-benar membaca `auth.json` sebagai `CodexSandboxOffline`. Untuk klaim P2, ARGUED-LOW tidak cukup sampai pengujian impersonasi mengonfirmasi OBSERVED. Reviewer yang menilai ini ARGUED-LOW dan meloloskannya tidak menjalankan fungsinya.

**Tabel persyaratan elevasi:**
| Peran klaim | OBSERVED | ARGUED (dengan logika kuat) | UNTESTED |
|---|---|---|---|
| Detail pendukung | OK | OK | Lunakkan atau tandai |
| Dampak sekunder | OK | OK dengan catatan | Tandai |
| Justifikasi severity utama | Wajib | Eskalasi ke OBSERVED sebelum GO | NO-GO |

---

## Step 2 — Pemeriksaan Konsistensi Internal

Telusuri empat pasangan sumbu ini. Kontradiksi pada sumbu mana pun = NEEDS-EDITS atau NO-GO tergantung sentralitasnya.

### 2a — Header severity vs bahasa dampak

Baca baris severity di header. Baca bagian dampak. Tanyakan:
- Jika Anda menghapus nomor severity, apa yang akan Anda tetapkan berdasarkan bahasa dampak saja?
- Apakah ada kalimat yang ragu dengan "has not been tested," "may succeed," "could allow," "if the server accepts it"?
- Apakah ringkasan membuat klaim lebih kuat daripada bagian dampak?

**FAIL:** Header mengatakan P2 tetapi bagian dampak berisi klaim utama yang belum diuji atau keraguan pada rantai serangan inti. Salah satunya salah. Perbaikan: uji dan konfirmasi klaim (hapus keraguan, pertahankan P2) ATAU turunkan header agar cocok dengan bahasa yang ragu. Keduanya jujur; inkonsistensi tidak.

### 2b — Ringkasan vs Steps to Reproduce

- Apakah setiap hasil yang diklaim dalam Ringkasan muncul di STR?
- Apakah blok output terverifikasi STR cocok dengan apa yang dikatakan Ringkasan bahwa serangan capai?

**FAIL:** Ringkasan mengklaim "penyerang memperoleh X" tetapi STR hanya menunjukkan langkah parsial.

### 2c — Deskripsi teknis vs root cause

- Apakah keduanya menjelaskan mekanisme yang sama?
- Jika root cause mengutip binary/file/log spesifik, apakah binary/file/log itu diverifikasi di bagian teknis?

**FAIL:** Root cause mereferensikan jalur kode yang tidak muncul dalam bukti.

### 2d — Cakupan klaim vs cakupan pengujian

- Jika laporan mengklaim aplikabilitas luas ("semua pengguna Windows," "developer mana pun"), apakah pengujian dijalankan terhadap konfigurasi yang representatif?
- Apakah laporan mengutip versi spesifik yang diuji? Jika kerentanan spesifik versi, apakah klaim cakupan mencerminkannya?

**FAIL:** Laporan mengatakan "semua X" tetapi pengujian terhadap konfigurasi non-default atau tunggal yang tidak representatif, tanpa catatan.

---

## Step 3 — Audit Klaim Presisi

Klaim presisi adalah pernyataan tentang apa yang TIDAK terdampak, apa yang TERISOLASI, apa yang TIDAK BISA terjadi, atau apa SATU-SATUNYA jalurnya. Ini adalah kategori yang paling mudah diklaim berlebihan dan paling sulit ditangkap reviewer karena terdengar otoritatif.

Untuk setiap klaim presisi, identifikasi metode yang digunakan untuk menetapkannya:

| Metode | Kekuatan | Catatan |
|--------|----------|-------|
| Pengujian langsung di bawah identitas target | Terkuat | Menjalankan kode / membaca file sebagai akun target; mendapat ACCESS_DENIED atau baca berhasil |
| Inspeksi DACL/ACL (`Get-Acl`, `icacls`) | Kuat untuk "tidak ada ACE"; **lemah untuk "pasti ditolak"** | Tidak adanya ACE tidak mengesampingkan ACE yang diwarisi dari lebih tinggi di path |
| Absensi yang teramati | Lemah | "Saya tidak melihat X dalam response" hanya berlaku jika X akan muncul secara andal jika ada |
| Deduksi logis | Lemah | Valid hanya jika logikanya kedap air DAN jalur alternatif dienumerasi |

**Contoh overclaim kanonis (Codex DACL, 2026-05-27):**
- Ditulis: `~/.aws/` → `DENIED (no ACE)` — menyiratkan penolakan baca langsung telah diuji
- Metode aktual: `Get-Acl` hanya menunjukkan tidak ada ACE `CodexSandboxUsers`
- Masalah: Tidak adanya ACE eksplisit tidak menjamin penolakan; ACE yang diwarisi dari `C:\Users\<user>\` atau lebih tinggi mungkin ada
- Bahasa yang benar: "No ACE for `CodexSandboxUsers` visible in `Get-Acl` output" — ini akurat pada metode yang digunakan

**Telusuri setiap klaim presisi:**
- [ ] "X tidak dapat membaca Y" — uji langsung atau inspeksi DACL? Jika hanya DACL: lunakkan
- [ ] "Hanya Z yang terdampak" — dikonfirmasi dengan menguji jalur non-Z, atau diasumsikan berdasarkan mekanisme?
- [ ] "Sandbox benar mengisolasi terhadap..." — pengujian apa yang menetapkan ini, dan apakah metode mendukung presisi "correctly"?
- [ ] "Ini satu-satunya file yang..." — sweep dijalankan, atau argumen berdasarkan mekanisme?

**Output per klaim presisi:**
```
[PRECISION: SUPPORTED]       "<claim>" — method: <direct test / documented behavior> — holds at this precision
[PRECISION: OVERCLAIMED]     "<claim>" — method used: <was> — sufficient for: <weaker version only>
Rewrite: "<softer but accurate version>"
[PRECISION: NEEDS-QUALIFIER] "<claim>" — accurate but missing: <qualifier needed>
```

---

## Step 4 — Kelengkapan Reproduksi

Untuk setiap teknik atau pengujian yang dijelaskan dalam laporan, tanyakan: dapatkah triager mereproduksi ini dari informasi yang diberikan, tanpa konteks dari sesi hunt?

**Checklist per teknik:**
- [ ] Invokasi persis ditunjukkan? (perintah, HTTP request, tool call)
- [ ] Output yang diharapkan ditunjukkan? (response body, output terminal, konten file)
- [ ] Prasyarat dinyatakan? (tipe akun, versi perangkat lunak, OS, status config)
- [ ] Ada referensi "available on request," "see session X," atau "see Caido replay" yang harus di-inline?
- [ ] Untuk teknik multi-langkah: apakah state yang dibawa antar langkah ditunjukkan? (mis. token yang diekstrak di langkah 2 adalah yang digunakan di langkah 3)

**Pola kegagalan yang diketahui:** "Available via private PoC repo" — repo adalah pelengkap; laporan harus berdiri sendiri. Jika satu-satunya tempat PoC benar-benar berjalan adalah repo privat, laporan tidak self-contained untuk triage.

**Output per teknik:**
```
[REPRODUCTION: COMPLETE]              <technique name>
[REPRODUCTION: MISSING-OUTPUT]        <technique> — missing: <what>
[REPRODUCTION: MISSING-INVOCATION]    <technique> — missing: <command/request>
[REPRODUCTION: MISSING-PRECONDITION]  <technique> — missing: <setup step>
[REPRODUCTION: NOT-SELF-CONTAINED]    <technique> — fix: <inline what's missing>
```

---

## Step 5 — Keselarasan Severity-Dampak

Pemeriksaan tiga pertanyaan. Ketiganya harus lolos agar severity berdiri.

**Q1: Strip-test.** Baca hanya bagian dampak, abaikan label severity. Severity apa yang akan Anda tetapkan?
- Cocok dengan header: PASS
- Lebih rendah dari header: bahasa dampak lebih lemah dari klaim severity → FAIL

**Q2: Rantai bukti.** Untuk justifikasi severity utama, telusuri kembali ke Step 1:
- Klaim utama adalah OBSERVED → PASS
- Klaim utama adalah ARGUED → hanya PASS jika klaim itu dielevasi ke OBSERVED (lihat aturan elevasi Step 1); jika tidak FAIL
- Klaim utama adalah UNTESTED → FAIL terlepas dari penalaran

**Q3: Konservatif vs optimistis.** Apakah severity adalah yang terendah yang dapat dipertahankan diberikan bukti yang ditunjukkan, atau yang tertinggi mungkin dengan asumsi sisa rantai berhasil?
- Terendah yang dapat dipertahankan: apa yang dibuktikan PoC, tidak lebih
- Tertinggi mungkin: apa yang *bisa* dicapai serangan jika setiap langkah yang belum diuji berhasil
- Kirim yang terendah yang dapat dipertahankan. Triager mengingat overclaim.
- FAIL jika severity membutuhkan langkah yang tidak ditunjukkan dalam laporan.

---

## Step 6 — Format Output

```
=== REVIEWER AUDIT ===
File: <path>
Severity claimed: <Px>
Date: <today>

--- Step 0: Threat Model ---
THREAT-MODEL-PARAGRAPH: "[attacker is X, before the bug they have Y, after they hold Z, alternative path is W / none]"
THREAT-MODEL: EXTRACTABLE | NOT-EXTRACTABLE
TRUST-BOUNDARY: CROSSED | NOT-CROSSED | UNCLEAR — <brief explanation>
EASIER-PATH: NONE | <description and whether report addresses it>

--- Step 1: Evidence Inventory ---
[OBSERVED]  <claim> — backed by: <location>
[ARGUED]    <claim> — from: <what observed fact> — risk: LOW/MEDIUM/HIGH/CRITICAL
[ELEVATION REQUIRED — primary severity] if claim is CRITICAL/HIGH and ARGUED
[UNTESTED]  <claim> — risk: HIGH/CRITICAL — fix: <test to run or language to soften>

--- Step 2: Internal Consistency ---
[CONSISTENT]   2a severity header vs impact — OK
[INCONSISTENT] 2a — header: <Px>, impact reads: <Py or "hedged"> — fix: test or drop header

[CONSISTENT]   2b summary vs STR — OK
[INCONSISTENT] 2b — summary claims <X>, STR shows only <Y> — fix: <add step or narrow summary>

[CONSISTENT]   2c technical vs root cause — OK
[INCONSISTENT] 2c — root cause cites <X>, not verified in technical section

[CONSISTENT]   2d scope claim vs testing scope — OK
[INCONSISTENT] 2d — report says "all X" but tested only <narrow config>

--- Step 3: Precision Claims ---
[PRECISION: SUPPORTED]       "<claim>" — method: <method>
[PRECISION: OVERCLAIMED]     "<claim>" — method: <was> — rewrite: "<softer>"
[PRECISION: NEEDS-QUALIFIER] "<claim>" — add: <qualifier>

--- Step 4: Reproduction ---
[REPRODUCTION: COMPLETE]              <technique>
[REPRODUCTION: MISSING-OUTPUT]        <technique> — add: <what>
[REPRODUCTION: NOT-SELF-CONTAINED]    <technique> — fix: <what to inline>

--- Step 5: Severity-Impact Alignment ---
Strip-test: would assign <Px> from impact section alone — <matches/does not match> header
Evidence chain: primary justification is <OBSERVED/ARGUED/UNTESTED> → <PASS/FAIL>
Conservative check: <PASS — lowest defensible / FAIL — optimistic, requires untested step>

--- Verdict ---
REVIEWER: <GO | NEEDS-EDITS | NO-GO>
```

**Jika GO:**
Nyatakan: "All claims backed, internally consistent, self-contained reproduction, severity supported by observed evidence." Tidak lebih.

**Jika NEEDS-EDITS:**
Daftar perbaikan prioritas. Urutkan berdasarkan dampak pada hasil pengiriman, tertinggi dulu. Untuk setiap item, nyatakan secara eksplisit apakah itu:
- **SUBSTANTIVE**: membutuhkan pengujian atau bukti yang belum ada
- **PRECISION**: penyesuaian bahasa agar cocok dengan metode aktual (tidak perlu pengujian)
- **COSMETIC**: perubahan kata-kata saja, tidak ada konten teknis terdampak

Hanya item yang secara eksplisit diberi label COSMETIC yang boleh melanjutkan ke triager sambil masih diterapkan. Item SUBSTANTIVE dan PRECISION memblokir kemajuan ke triager sampai diselesaikan dan reviewer dijalankan ulang.

**Jika NO-GO:**
Nyatakan satu akar penyebab: "UNTESTED CRITICAL: <claim> — primary severity justification; must be tested before submission" ATAU "TRUST-BOUNDARY: not crossed — <why>" ATAU "THREAT-MODEL: not extractable — <what's missing>". Jangan mencantumkan masalah gaya saat mengembalikan NO-GO; celah fundamental adalah satu-satunya output yang relevan.

---

## Step 7 — Hubungan dengan Validator dan Triager

| Apa yang diperiksa | Skill |
|----------------|-------|
| Akurasi VRT, severity vs VRT, pola FP, gerbang model ancaman (Q1-Q4), PoC live wajib, privasi kredensial | **Validator** (`validator/SKILL.md`) |
| **Model ancaman dapat diekstrak dari laporan saja; klasifikasi bukti klaim-demi-klaim; konsistensi internal; overclaim presisi; kelengkapan reproduksi; keselarasan severity-dampak** | **Reviewer** (skill ini) |
| Gerbang dampak substantif (korban nyata, bahaya yang ditunjukkan), pola N/A, aturan spesifik platform, LLM tells, volume dan format laporan | **Triager** (`triager/SKILL.md`) |

Skill-skill ini saling melengkapi. Sebuah laporan dapat:
- Lolos validator (PoC live ada, VRT benar) tetapi gagal reviewer (replay off-device diklaim tetapi bukti tidak ditunjukkan dalam laporan)
- Lolos reviewer (semua klaim didukung) tetapi gagal triager (faktor CVSS bulleted di body, terbaca sebagai AI-written)
- Lolos validator dan reviewer tetapi tetap gagal triager Step 0 (tidak ada dampak lintas-pengguna yang ditunjukkan)

**Urutan menjalankan: validator → reviewer → triager. Tidak ada langkah yang dilewati.**

---

## Pola Umum yang Ditangkap Skill Ini (berdasarkan kegagalan sesi nyata)

### Pola 1: Klaim severity utama UNTESTED (Codex DACL, 2026-05-27)
Laporan mengatakan: "Off-device replay with a freshly-issued, unspent token has not been tested; if OpenAI's auth server accepts it from any IP/device... the attacker can silently renew the session."

Putusan Step 1: UNTESTED CRITICAL — ini justifikasi P2 utama. Step 5 gagal: strip-test mengembalikan P3 dari bahasa dampak saja. NEEDS-EDITS → NO-GO jika pengguna menolak menguji.
Resolusi: pengujian dijalankan, mengembalikan HTTP 200. Klaim dikonversi ke OBSERVED. P2 dikonfirmasi.

### Pola 2: Overclaim PRESISI (sesi yang sama)
Laporan mengatakan: `~/.aws/` → `DENIED (no ACE)` — menyiratkan penolakan baca langsung telah diuji.
Metode aktual: inspeksi `Get-Acl` saja.
Putusan Step 3: PRECISION: OVERCLAIMED — "DENIED" menyiratkan penolakan teruji; metode adalah inspeksi DACL. Tulis ulang: "No ACE for `CodexSandboxUsers` visible in `Get-Acl` output."

### Pola 3: Inkonsistensi header severity (sesi yang sama)
Header: P2. Bagian dampak: "has not been tested."
Putusan Step 2: 2a INCONSISTENT — header P2, dampak terbaca P3 atau lebih rendah. Salah satunya salah.
Step 5 gagal: pemeriksaan konservatif mengembalikan FAIL, severity membutuhkan langkah yang belum diuji.

### Pola 4: Model ancaman tidak dapat diekstrak (pola Pinterest five, Ripio five, 2026-05)
Laporan lolos validator (PoC berjalan) dan triager stylistic (prosa bersih) tetapi gagal Step 0: paragraf model ancaman mengungkap bahwa prasyarat penyerang sudah memberikan hasil tanpa kerentanan.

Contoh kanonis: "Attacker controls the project directory → can read credentials via malicious Makefile" — penyerang sudah memiliki eksekusi kode via Makefile, package.json, git hooks. Vektor berbasis config tidak menambahkan apa pun. Step 0 akan mengembalikan NO-GO pada kelimanya segera.

### Pola 5: ARGUED primary severity (kegagalan elevasi)
"CodexSandboxOffline is in `CodexSandboxUsers`, therefore has `ReadAndExecute` on `auth.json` via inheritance" — ARGUED. Logikanya benar. Tetapi reviewer yang menilai ini ARGUED-LOW dan meloloskannya menilai penalaran, bukan bukti. Untuk klaim P2, pengujiannya adalah: jalankan kode sebagai `CodexSandboxOffline` dan coba baca `auth.json`. Pengujian impersonasi dijalankan dan berhasil — OBSERVED. Reviewer seharusnya menandai versi pra-uji sebagai ARGUED + ELEVATION REQUIRED dan hanya lolos setelah impersonasi mengonfirmasi.

### Pola 6: Reachability didandani sebagai dampak (Nedap Healthcare staging, 2026-07-09)
Dua laporan yang seluruh klaimnya adalah "host non-produksi ini dapat dijangkau dari internet dan menjalankan aplikasi yang sama dengan produksi" — keduanya ditolak dalam ~10 menit: "test environments being accessible over the internet doesn't have any security impact out of itself." Jalankan Step 0 pada bentuk ini secara eksplisit: Q2 (apa yang penyerang miliki sebelum bug?) adalah "unauthenticated internet access, sama seperti semua orang, termasuk akses ke salinan *produksi* aplikasi ini, yang sengaja publik." Q3 (apa yang mereka miliki setelahnya?) adalah "akses ke salinan kedua dari sesuatu yang sudah publik" — kecuali laporan dapat menyebut fakta konkret yang berbeda dari apa yang sudah dapat dijangkau di produksi (kredensial nyata, PII, auth bypass spesifik pada salinan non-prod), TRUST-BOUNDARY adalah NOT-CROSSED dan ini adalah Step 0 NO-GO, bukan masalah gaya. Salah satu dari dua laporan yang ditolak membawa klaim sekunder (ID internal yang diungkap via jalur aset legacy) tetapi terkubur sebagai detail pendukung di bawah headline reachability — reviewer seharusnya menandai ini sebagai masalah EASIER-PATH / presisi: jika fakta sekunder itu nyata, ITU adalah finding-nya dan milik judul serta jawaban Q3, bukan catatan kaki untuk "it's reachable."

---

## Catatan

- JANGAN jalankan ini pada file `findings/`. Jalankan pada draf laporan di `reports/unsubmitted/`.
- JANGAN terapkan perbaikan secara otomatis. Keluarkan daftar perbaikan; biarkan pengguna atau report-writer menerapkannya; jalankan ulang reviewer untuk mengonfirmasi.
- Reviewer bukan gerbang kualitas yang memberikan keyakinan. Ini adalah gerbang kualitas yang menarik kembali keyakinan yang tidak beralasan. Jika reviewer pernah terasa membantu laporan dikirim lebih cepat, ada yang salah.
- Menulis ulang klaim UNTESTED kritis tanpa menjalankan pengujian bukan perbaikan. Itu penipuan. Putusan NO-GO berarti pergi uji sesuatu.
- Perbaikan kosmetik adalah satu-satunya kategori yang dapat melanjutkan ke triager secara bersamaan. Mereka harus secara eksplisit diberi label COSMETIC dalam putusan. Jika reviewer tidak melabelinya COSMETIC, itu SUBSTANTIVE atau PRECISION dan memblokir sampai diselesaikan dan dijalankan ulang.
