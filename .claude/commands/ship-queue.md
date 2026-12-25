---
description: Daftar semua laporan yang belum dikirim di semua target, urutkan berdasarkan prioritas-kirim, pandu proses pengiriman. Menjalankan kebijakan "kirim semuanya" Mudhaxk dengan pengurutan + pelacakan.
argument-hint: "[optional: target-slug] [optional: top=N] [optional: severity>=P3]"
---

# /ship-queue — Kuras backlog yang belum dikirim

Argumen: `$ARGUMENTS`

## Mengapa ini ada

Laporan yang belum dikirim = $0. Setiap hari sebuah laporan duduk di `reports/unsubmitted/` adalah hari seorang hunter pesaing mungkin mengirim temuan yang sama (dan di beberapa platform, satu hari lebih dekat ke bug yang diam-diam ditambal dan laporannya menjadi tidak berharga). Pada kondisi saat ini 89 belum dikirim vs 85 sudah dikirim, sekitar setengah inventaris adalah modal mati. Perintah ini memunculkannya, mengurutkannya, dan membantu Anda mengirim.

**Aturan keras (dari CLAUDE.md):** kirim semuanya yang lolos triager Step 0 — jangan pernah menyensor sendiri karena dugaan duplikat. Platform yang memutuskan status duplikat; bukan Anda. Perintah ini TIDAK memfilter berdasarkan dugaan-duplikat; ia mengurutkan berdasarkan prioritas-kirim dan Anda mengirim.

## Step 1 — Pindai semua laporan yang belum dikirim

Glob untuk setiap file: `targets/*/reports/unsubmitted/*.md`

Untuk setiap file, ekstrak:
- **target** = direktori induk di bawah `targets/`
- **filename** = slug laporan
- **title** = baris H1 atau H2 pertama di file (strip `#`/`##` di depan)
- **severity** = parse kecocokan pertama untuk `Severity:\s*(P[1-4]|Critical|High|Medium|Low|Informational)` di body file. Normalisasi ke P1-P5.
- **age_days** = hari sejak file terakhir dimodifikasi (Bash: `(($(date +%s) - $(stat -c %Y file)) / 86400))`)
- **platform** = baca 5 baris pertama `targets/<target>/CLAUDE.md`, parse field `Platform:`
- **est_payout** = baca CLAUDE.md yang sama, parse tabel `Reward Tiers` untuk severity yang cocok. Jika tabel tidak ada → fallback default per-platform: Bugcrowd P3=$500, P2=$2k, P1=$5k; Intigriti serupa; Yeswehack ~70% dari ini; Apple P3=$1k, P2=$5k, P1=$15k; program CVD-saja (Zerocopter dll) = "acknowledgement, no $".
- **status** = grep file untuk salah satu dari: `triager-status:`, `validator-status:`, `BLOCKED:`, `NEEDS-PEER`, `DRAFT-INCOMPLETE`. Jika tidak ada, default `READY`.

Jika argumen berisi `target-slug`, filter hanya ke target itu. Jika `severity>=P3`, filter ke severity ≤ P3 (angka lebih rendah = severity lebih tinggi).

## Step 2 — Urutkan berdasarkan prioritas-kirim

Skor setiap laporan:
```
score = severity_weight × age_factor × payout_factor × ready_factor

severity_weight:  P1=10, P2=6, P3=3, P4=1, P5=0.5
age_factor:       min(age_days / 7, 4)   # caps at 4 — older = more urgent (decay risk)
payout_factor:    log10(est_payout_usd + 10) / 3   # 0 for CVD, ~1 for $1k, ~1.4 for $30k
ready_factor:     READY=1.0, NEEDS-PEER=0.6, BLOCKED=0.0, DRAFT-INCOMPLETE=0.3
```

Urutkan menurun. Jika argumen `top=N` diberikan, potong ke N.

## Step 3 — Keluarkan tabel

Cetak satu tabel per platform (agar pengguna dapat mengirim batch pada satu platform):

```
=== Bugcrowd (N reports, est. $X-$Y range) ===

#  Score  Sev  Age   Target           Title                                              Status   Path
1  18.2   P2   12d   accredible       IDOR mass assignment on /api/v2/exports             READY    targets/accredible/reports/unsubmitted/idor-exports.md
2  14.0   P3    3d   conceptboard     Blind SSRF in media library URL fetch               READY    targets/conceptboard/reports/unsubmitted/blind-ssrf-media-library.md
...

=== Intigriti (N reports) ===
...

=== Zerocopter (N reports — CVD-only, acknowledgement) ===
...
```

Setelah tabel, cetak ringkasan satu baris:
```
TOTAL: 89 unsubmitted | READY: 71 | BLOCKED: 8 | NEEDS-PEER: 7 | DRAFT-INCOMPLETE: 3
EST. UNREALIZED VALUE (READY only): $X-$Y
```

## Step 4 — Panduan pengiriman (interaktif)

Setelah mencetak tabel, tanyakan pengguna (satu baris):
> Kirim yang mana? (mis., "1,2,5", "top 3", "all P1+P2", "skip" untuk hanya meninjau)

Untuk setiap laporan yang dipilih:

1. **Pemeriksaan pra-terbang** — jalankan validator + triager Step 0 jika status belum `READY`. Jika keduanya menurunkan atau NO-GO, perbarui laporan inline, minta pengguna mengonfirmasi ulang.

2. **Cetak konten siap-kirim** — `Read` file laporan, keluarkan verbatim dalam blok berpagar berjudul `--- PASTE INTO <platform> ---`.

3. **Cetak URL spesifik platform** — untuk target, keluarkan URL kirim:
- Bugcrowd → `https://bugcrowd.com/<program-slug>/submissions/new`
- Intigriti → `https://app.intigriti.com/researcher/programs/<program>/<program-slug>/detail`
- Yeswehack → `https://yeswehack.com/programs/<program-slug>`
- Zerocopter → `https://app.zerocopter.com/research/`
- Apple → `https://security.apple.com/research/`
- Self-hosted → baca `Program URL` di CLAUDE.md

4. **Tunggu konfirmasi** — pengguna menempel kembali ID laporan yang diberikan platform (atau mengetik `skip`/`failed`/`dup-flagged`).

5. **Saat konfirmasi:**
- Pindahkan file: `targets/<target>/reports/unsubmitted/<slug>.md` → `targets/<target>/reports/submitted/<YYYY-MM-DD>-<report-id>-<slug>.md`
- Tambahkan baris ke tabel `Submitted Findings` di `targets/<target>/CLAUDE.md`:
```
| <date> | <report-id> — <title> | <severity> | Awaiting triage | — |
```
- Jika ada Caido finding untuk PoC ini (periksa `mcp__caido__caido_list_findings` untuk judul yang cocok), perbarui deskripsinya dengan report-id.
- Kirim notifikasi lokal (notify.mjs) `-Type session -Target <target> -Message "Submitted: <report-id> — <title> (<severity>) → <platform>"`.

6. **Pada `skip` atau `failed`:** biarkan file di tempatnya. Tambahkan catatan satu baris ke file: `<!-- ship-queue YYYY-MM-DD: skipped because: <reason from user> -->`.

7. **Pada `dup-flagged`:** pindahkan file ke `targets/<target>/reports/submitted/duplicates/<date>-<slug>.md`. Tambahkan ke tabel CLAUDE.md dengan status `Duplicate`. Ini duplikat yang dikonfirmasi platform, BUKAN dugaan sendiri.

## Step 5 — Ringkasan akhir sesi

Setelah panduan, cetak:
```
=== /ship-queue session summary ===
Reviewed:    N reports
Submitted:   N reports
Skipped:     N (with reasons logged inline)
Dup-flagged: N
Total est. value submitted: $X-$Y
Remaining unsubmitted: N (run /ship-queue again to continue)
```

Kirim satu notifikasi lokal (notify.mjs) final `-Type session` dengan ringkasan ini.

## Catatan

- Perintah ini TIDAK memodifikasi konten laporan (kecuali menambahkan komentar alasan-skip). Teks pengiriman berasal dari apa yang sudah didraf.
- Perintah ini TIDAK menentukan status duplikat. Platform yang melakukannya.
- Perintah ini TIDAK melewati validator/triager — jika laporan belum divalidasi, ia divalidasi sebelum diberikan ke pengguna.
- **Target throughput:** 5-10 laporan per sesi /ship-queue. Jangan mencoba melakukan semua 89 dalam satu duduk; begitulah kesalahan terjadi saat tempel-di-platform.
- **Kadensi eksekusi terbaik:** setiap pagi, 30 menit, kirim 5-8. Pada 7×30 = 210 menit/minggu, backlog 89 laporan selesai dalam ~3 minggu eksekusi harian yang disiplin.

## Sekarang Eksekusi

Jalankan Step 1 → 5 secara berurutan. Ringkas dalam tabel; verbose hanya saat mencetak konten pengiriman. Pengguna akan menempel ke UI platform — apa pun yang merusak kesetiaan tempel (prefix ekstra, nomor baris, dll) adalah bug.
