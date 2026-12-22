---
name: intel
description: Pengumpulan intelijen pra-hunt. Jalankan ini SEBELUM /request-analyzer dan SEBELUM /hunt pada target baru atau sesi baru pada target yang sudah dikenal. Menghasilkan bobot skoring spesifik target, daftar hipotesis berprobabilitas tinggi, dan pola kegagalan untuk dilewati.
argument-hint: "[target.com or program-name]"
---

Jalankan intelijen pra-hunt untuk `$ARGUMENTS`. Ini adalah Step 0 dari setiap hunt — sebelum analyzer, sebelum skoring, sebelum sesi apa pun dimulai.

## Mengapa Intel Dulu
Skoring permukaan generik memperlakukan semua target sama. Intel membuat skoring spesifik target.
Target fintech memiliki kelas bug berprobabilitas tinggi yang berbeda dari dashboard SaaS.
Setelah 2+ hari pada target, Anda telah mengakumulasi data sinyal yang seharusnya menyesuaikan bobot Anda.
Menjalankan /intel dulu berarti setiap hipotesis yang Anda hasilkan sudah difilter oleh apa yang benar-benar rusak pada target spesifik ini.

## Step 1 — Muat Pengetahuan Target Sebelumnya
Baca secara berurutan:
1. `targets/$ARGUMENTS/.claude/CLAUDE.md` — scope, tech stack, gadget yang diketahui
2. `targets/$ARGUMENTS/primitives/` — daftar semua gadget terkonfirmasi
3. `targets/$ARGUMENTS/findings/` — daftar semua finding terkonfirmasi
4. `targets/$ARGUMENTS/notes/failure-patterns.md` — apa yang telah terbukti mati pada target ini
5. `targets/$ARGUMENTS/notes/daily-review-*.md` (3 terakhir) — pola sinyal terbaru

## Step 2 — Intelijen Eksternal
Gunakan web search untuk masing-masing berikut:

**Laporan yang diungkap:**
- Cari: `site:hackerone.com [program-name] disclosed`
- Cari: `site:bugcrowd.com [program-name] vulnerability`
- Ekstrak: 5 kelas bug teratas yang ditemukan, endpoint umum yang dieksploitasi, severity rata-rata

**Intelijen CVE dan framework:**
- Identifikasi tech stack dari CLAUDE.md atau dari output recon sebelumnya
- Cari CVE untuk setiap komponen utama: `CVE [framework/library] [year] authentication`
- Cari: `[target company name] security vulnerability 2025 2026`
- Cari: `[target company name] bug bounty writeup`

**Apa yang berubah baru-baru ini:**
- Cari: `[target] changelog security` atau `[target] release notes`
- Cari: "fixed auth", "patched", "access control", "rate limit", "permissions"
- Perbaikan terbaru = pola yang sama mungkin ada di tempat lain dalam codebase

## Step 3 — Bobot Skoring Permukaan Adaptif
Berdasarkan intel yang dikumpulkan, hasilkan **penyesuaian skoring spesifik target** yang menimpa bobot default untuk sesi berikutnya pada target ini.

Bobot default (dari CLAUDE.md):
```
+3 auth/financial  +2 user-id/multi-step  -2 static  -3 already-tested
```

Sesuaikan berdasarkan apa yang diungkap intel:
```
Example adjustments for a fintech target with known IDOR history:
IDOR signals historically: +5 (was +2)
Race condition: dead on this target from prior testing: -4 (was no penalty)
Auth bypass: +4 (disclosed reports show this is common)
GraphQL: not in scope: -5
```

Keluarkan bobot yang disesuaikan sebagai tabel. Bobot ini berlaku untuk SEMUA skoring permukaan di sesi berikutnya sampai daily-review memperbaruinya.

## Step 4 — Pemeriksaan Pola Kegagalan
Baca `targets/$ARGUMENTS/notes/failure-patterns.md`.
Daftar semua pola endpoint yang sudah terbukti mati — jangan jadwalkan pengujian untuk ini.

## Step 5 — Matriks Prioritas Tech Stack
Berdasarkan stack yang terdeteksi, hasilkan daftar berperingkat kelas bug paling mungkin:

| Stack detected | Highest probability | Second | Third |
|---------------|--------------------|----|-----|
| Node.js + MongoDB | NoSQLi, prototype pollution | IDOR | Mass assignment |
| Rails | Mass assignment | IDOR | CSRF bypass |
| Laravel | IDOR, SQLi | Open redirect | Mass assignment |
| Next.js + GraphQL | GraphQL IDOR, introspection | JWT | Mass assignment |
| Spring/Java | SSTI (Thymeleaf), XXE | Deserialization | SSRF |
| Django | IDOR | CSRF bypass | SSRF |
| Payment/fintech | Business logic, race | IDOR financial | Auth bypass |
| Multi-tenant SaaS | IDOR across tenants | Privilege escalation | Mass assignment |

Jika stack tidak diketahui: tandai dan jalankan /recon sebelum melanjutkan.

## Step 6 — Deteksi Peluang Chain Dini
Berdasarkan primitive sebelumnya dan sinyal 40–69% apa pun di catatan:
- Apakah ada 2+ sinyal lemah yang menyentuh objek user atau alur kerja yang sama?
- Jika ya: tandai segera sebagai kandidat /chain-exploration
- Ini adalah deteksi chain paling dini yang mungkin — sebelum sesi baru apa pun dimulai

## Format Output
```
## Intel Report: [target] — [date]

### Target Profile
- Industry: [fintech | SaaS | e-commerce | enterprise | other]
- Tech stack: [detected components]
- Days hunted: [N]
- Confirmed findings: [N] (list)
- Active primitives: [N] (list)

### Adjusted Scoring Weights (override defaults for this target)
| Signal type | Default | Adjusted | Reason |
|-------------|---------|----------|--------|
| IDOR | +2 | +4 | Prior confirmed IDOR on this target |
| Race condition | +3 | +1 | 3 sessions, zero variance — likely defended |
| Auth bypass | +3 | +5 | 2 disclosed reports show auth issues |

### Failure Patterns (skip these)
- [endpoint pattern]: [why it's dead]

### High-Probability Hypothesis Queue (pre-scored)
Sorted by combined intel score + surface score:
1. [Hypothesis] — score [N] — reason: [why this is first]
2. [Hypothesis] — score [N]
3. [Hypothesis] — score [N]

### Early Chain Candidates
- Signal A ([confidence]%) + Signal B ([confidence]%) → [chain type] — run /chain-exploration

### Recommended Session Sequence
1. /recon (if tech stack unknown)
2. /request-analyzer on [these specific endpoints]
3. /hunt [focus based on intel]
```

## Setelah Intel
Berikan bobot skoring yang disesuaikan ke /request-analyzer secara eksplisit:
"Use these scoring adjustments: [table from intel output]"

Simpan laporan intel lengkap ke `targets/[target]/notes/intel-[date].md`.
