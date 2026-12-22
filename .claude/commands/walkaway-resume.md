---
description: Lanjutkan sesi walkaway paling baru untuk sebuah target — baca catatan akhir sesi terakhir dan lanjutkan dari "Next hypothesis"
argument-hint: "[target] [opsional: focus-area override]"
---

# Lanjutkan Sesi Walkaway

Target: `$ARGUMENTS`

## Step 1 — Temukan Catatan Akhir Sesi Paling Baru

Temukan catatan akhir sesi terbaru untuk target. Jalankan dalam urutan ini sampai ada yang cocok:

```
Glob: targets/<target>/notes/session-end-*-walkaway.md
```

Urutkan berdasarkan nama file menurun (tanggal berformat `YYYY-MM-DD` sehingga urutan leksikal = kronologis). Pilih yang paling baru.

Jika tidak ada `*-walkaway.md`, fallback ke:
```
Glob: targets/<target>/notes/session-end-*.md
```

Jika masih tidak ada, batalkan dan beri tahu pengguna: "No prior session-end note found for `<target>`. Start with /walkaway instead."

## Step 2 — Baca dan Ekstrak State

Baca catatan yang dipilih. Ekstrak:
- **Endpoint yang sudah diuji** (lewati ini saat melanjutkan kecuali sudutnya benar-benar baru)
- **Pola kegagalan** yang terkonfirmasi (cross-check terhadap `targets/<target>/notes/failure-patterns.md` — tambahkan yang hilang)
- **Thread terbuka** (sinyal 40–59% yang layak satu sudut lagi) — ini target pertama Anda
- **Hipotesis berikutnya** (titik lanjut yang terdokumentasi) — ini menjadi hipotesis sesi
- **Akun/state yang sudah dibuat** — JANGAN buat ulang; gunakan ulang

## Step 3 — Pemeriksaan Kewajaran terhadap State Saat Ini

Sebelum melanjutkan, verifikasi state yang dibawa masih berlaku:
- Akun yang direferensikan masih ada (jangan asumsikan — periksa `notes/accounts.md` atau uji login)
- Endpoint yang direferensikan masih merespons (satu request baseline cepat per endpoint kritis)
- Jika program telah berubah scope atau dijeda sejak tanggal catatan, batalkan dan tandai

## Step 4 — Deklarasikan Niat Sesi Lanjutan

Keluarkan blok niat sesi standar, diisi dari catatan:
```
Session type:     resume
Target:           <target>
Endpoint:         <from "Next hypothesis">
Bug class:        <from "Next hypothesis">
Hypothesis:       <verbatim from note>
Success condition:<verbatim from note>
Resuming from:    <session-end note filename>
Already tested:   <one-line summary of skip list>
```

## Step 5 — Eksekusi sebagai Walkaway

Dari sini, berperilaku persis seperti `/walkaway` — kontrak otonom yang sama:
- Jangan minta input
- Jangan berhenti hacking
- POC atau GTFO
- Skill dulu, lalu kreativitas
- Ekspansi permukaan diizinkan (dork, JS recon, fuzzing)
- Akun self-serve
- Pemulihan compaction: tulis `session-end-[YYYY-MM-DD]-walkaway.md` BARU sebelum compact berikutnya

Jika `$ARGUMENTS` menyertakan token kedua, perlakukan sebagai focus-area override (menggantikan bug class dari catatan untuk pemuatan skill).

Jalankan alur kerja hunting penuh per `.claude/commands/hunt.md` Steps 0–9, dimulai dari hipotesis yang dilanjutkan. Kontrak otonom walkaway MENIMPA prompt "ask the user" apa pun di dalam `/hunt`.

Mulai.
