---
description: Hasilkan brief scope program yang bersih dan dapat dibagikan — hanya info publik, tanpa riset internal
argument-hint: "<target-slug>"
---

Hasilkan brief program yang bersih dan bersifat publik untuk target `$ARGUMENTS`. Aman dibagikan kepada hunter mana pun. Hanya berisi informasi yang dapat ditemukan di halaman program — tanpa leads, findings, atau riset internal.

## Step 1 — Muat Data Target

Baca `targets/$ARGUMENTS/CLAUDE.md`.

Jika file tidak ada: berhenti dan katakan "No target found for slug '$ARGUMENTS'. Run /import-program first."

## Step 2 — Keluarkan Brief

Menggunakan HANYA data dari CLAUDE.md (tidak ada dari notes/, leads/, primitives/, findings/, atau reports/), keluarkan dokumen berikut:

---

```
# <Program Name> — Bug Bounty Scope Brief
Platform: <platform>
Program URL: <program_url>
```

### Tentang Perusahaan
<Deskripsi 1–2 kalimat tentang apa yang dilakukan perusahaan/produk>

### Tier Bounty
<Tabel hadiah lengkap dari CLAUDE.md>

### Aset Dalam Scope

**Web:**
<Daftar setiap URL web dalam scope dengan label prioritasnya>

**API:**
<Daftar setiap endpoint API dalam scope dengan label prioritasnya>

**Mobile:**
<Daftar Android/iOS jika ada. Lewati bagian jika tidak ada.>

**Lainnya:**
<Aset dalam scope lainnya. Lewati jika tidak ada.>

### Di Luar Scope
<Daftar bullet semua pengecualian eksplisit>

### Kerentanan yang Memenuhi Syarat
<Daftar bullet jenis kerentanan yang diterima>

### Kerentanan yang Tidak Memenuhi Syarat
<Daftar bullet jenis kerentanan yang ditolak secara eksplisit>

### Pembatasan Pengujian
<Aturan keras — no DoS, no automated scanning, rate limits, aturan prod vs staging, dll.>

### Penyiapan Akun
<Cara membuat akun uji — URL self-reg, persyaratan email alias, nomor kartu uji, alur OAuth, langkah verifikasi yang diperlukan>

### Model Auth
<Tipe token, lokasi token, endpoint auth kunci jika diketahui>

### Catatan Khusus
<Duplikat yang diketahui, item WONTFIX, pengumuman program, status NDA, apa pun yang perlu diketahui hunter sebelum memulai>

---

## Step 3 — Tawarkan PDF

Setelah mencetak, tanyakan: "Want this exported to a PDF file?"

Jika ya: tulis konten ke `targets/$ARGUMENTS/reports/<slug>-scope-brief.md` dan beri tahu pengguna path-nya. (Pembuatan PDF membutuhkan tool eksternal — tawarkan untuk menulisnya sebagai file Markdown yang terformat rapi sebagai gantinya dan catat bahwa pengguna dapat mengonversinya dengan Pandoc atau renderer Markdown.)
