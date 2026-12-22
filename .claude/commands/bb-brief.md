---
description: Hasilkan brief serah terima riset lengkap — scope + semua recon, permukaan yang diuji, leads, primitives, findings, dan thread terbuka
argument-hint: "<target-slug>"
---

Hasilkan brief serah terima yang komprehensif untuk target `$ARGUMENTS`. Mencakup semuanya: scope program, temuan recon, permukaan yang diuji, jalan buntu, bug terkonfirmasi, lead terbuka, dan thread yang tersisa. Gunakan ini saat menyerahkan target kepada hunter lain yang membutuhkan gambaran lengkap.

## Step 1 — Kumpulkan Semua Data Target

Baca berikut secara paralel:

1. `targets/$ARGUMENTS/CLAUDE.md` — detail program, scope, model auth
2. Gunakan Glob `targets/$ARGUMENTS/notes/*.md` — ambil semua file catatan, lalu baca yang paling relevan: catatan recon, catatan walkaway akhir sesi, failure-patterns, scoring-weights
3. Gunakan Glob `targets/$ARGUMENTS/leads/*.md` — baca semua file lead
4. Gunakan Glob `targets/$ARGUMENTS/primitives/*.md` — baca semua file primitive
5. Gunakan Glob `targets/$ARGUMENTS/findings/*.md` — baca semua file finding terkonfirmasi

Jika `targets/$ARGUMENTS/CLAUDE.md` tidak ada: berhenti dan katakan "No target found for slug '$ARGUMENTS'. Run /import-program first."

Jika leads/, primitives/, findings/ kosong: catat "No research data yet — use /scope for a clean program brief instead." dan keluarkan brief khusus scope (sama seperti perintah /scope).

## Step 2 — Bangun dan Keluarkan Brief Serah Terima

Keluarkan dokumen berikut. Lewati bagian apa pun yang tidak memiliki data (jangan tulis header bagian kosong).

---

```
# <Program Name> — Bug Bounty Handoff Brief
Platform: <platform>
Program URL: <program_url>
Prepared: <today's date>
Research status: [Untested | Partially tested | Deeply tested]
```

### Tentang Perusahaan
<Deskripsi 1–2 kalimat. Sertakan konteks akuisisi jika relevan (mis. "ProfitWell, acquired by Paddle in 2022").>

### Tier Bounty
<Tabel hadiah lengkap>

### Aset Dalam Scope
<Semua URL dan API dalam scope dengan label prioritas. Sertakan subdomain yang ditemukan selama recon yang tidak ada di halaman program — beri label "(recon-discovered)".>

### Di Luar Scope
<Semua pengecualian eksplisit>

### Pembatasan Pengujian
<Aturan keras>

---

### Technology Stack
<Semua yang dipelajari tentang backend, frontend, framework auth, CDN, desain API, infra — dari catatan recon. Lewati jika recon belum dilakukan.>

### Peta Subdomain
<Semua subdomain yang ditemukan, bertingkat berdasarkan nilai (Tier 1 app/API → Tier 2 dev/test → Tier 3 supporting). Lewati jika recon belum dilakukan.>

### Permukaan API
<Inventaris endpoint dengan tabel klasifikasi kandidat IDOR. Sertakan HTTP method + path + apa vektor IDOR-nya. Lewati jika recon belum dilakukan.>

---

### Apa yang Sudah Diuji
<Rangkuman semua hipotesis yang diuji dan hasilnya. Format masing-masing sebagai:>

```
[TECHNIQUE/SURFACE]: <what was tested> → <result> → <confidence%> → <outcome>
```

<Kelompokkan berdasarkan: Cross-tenant IDOR | Auth lifecycle | Race conditions | Mass assignment | Header bypass | GitHub/credential leaks | Other>

### Permukaan Mati (Jangan Dikunjungi Lagi)
<Permukaan yang terkonfirmasi negatif. Format:>
```
[surface]: tested <N> angles → all negative → reason → skip
```

---

### Temuan Terkonfirmasi
<Satu subbagian per primitive atau finding. Untuk masing-masing:>

**[Severity] — [Title]**
- Endpoint: `METHOD /path`
- Confidence: X%
- Bug class: <CWE>
- Reproducer: <full curl/script block>
- Confirmed behavior: <exact output observed>
- Impact: <why this matters>
- CVSS: <score + vector>
- Evidence: <file paths to raw evidence>
- Submission status: <Not submitted | Submitted | Accepted | Duplicate>

### Lead Terbuka
<Satu subbagian per lead. Format:>

**[Confidence%] — [Title]**
- Endpoint: `METHOD /path`
- Bug class: <class>
- What was observed: <signal>
- Why not confirmed yet: <blocker>
- Reproducer (partial): <what you have so far>
- To confirm: <exact next step>

---

### Thread Terbuka (Belum Diuji / Terblokir)
<Tabel permukaan serangan yang tersisa dan apa yang memblokirnya:>

| Thread | Blocker | Potential severity | Recommended approach |
|---|---|---|---|
| <surface> | <blocker: paid feature / needs tool / needs auth> | <P1–P5> | <what to do> |

---

### Penyiapan Akun
<Semua akun uji yang dibuat, API token yang diperoleh, alur undangan yang disiapkan. Sertakan:>
- Kredensial akun (gunakan domain uji)
- Lokasi API token (cara menemukannya setelah login)
- Persyaratan integrasi apa pun (Stripe test mode, dll.)

### Dari Mana Memulai
<Daftar berurutan langkah pertama yang direkomendasikan untuk hunter penerima, berdasarkan apa yang sudah disingkirkan dan apa yang masih terbuka:>

1. **Segera** — <thread terbuka bernilai tertinggi atau primitive terkonfirmasi yang belum dikirim>
2. **Sesi 1** — <permukaan belum diuji berikutnya yang paling bernilai>
3. **Jika akses berbayar tersedia** — <apa yang menjadi mungkin dengan akun berbayar/upgrade>
4. **Membutuhkan tools** — <apa yang membutuhkan Burp/tooling spesifik>

---

## Step 3 — Tawarkan Ekspor PDF

Setelah mencetak, tanyakan: "Want this exported to a file?"

Jika ya: tulis konten ke `targets/$ARGUMENTS/reports/<slug>-handoff-brief-<YYYY-MM-DD>.md` dan konfirmasi path-nya. Catat bahwa pengguna dapat mengonversi Markdown ke PDF dengan Pandoc (`pandoc <file>.md -o <file>.pdf`) atau renderer Markdown apa pun.
