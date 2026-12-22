---
description: Gabungkan 2+ sinyal lemah (40-59%) untuk menguji interaksinya sebagai chain. Berbeda dari /chain-builder yang dimulai dari primitive terkonfirmasi.
argument-hint: "[signal-file-1] [signal-file-2] [optional: signal-file-3]"
---

Jelajahi interaksi chain antara sinyal lemah: `$ARGUMENTS`

## Tujuan
Perintah ini untuk sinyal di bawah 60% yang secara individual tidak memenuhi syarat untuk eksploitasi penuh tetapi dapat bergabung menjadi chain kritis. IDOR berkeyakinan rendah + bypass rate limit lemah = potensi ATO saat digabungkan.

Ini BUKAN sama dengan `/chain-builder` (yang membutuhkan primitive terkonfirmasi ≥85% sebagai titik awal).

## Kondisi Pemicu dan Pagar Pengaman
Jalankan ini ketika Anda memiliki 2–3 sinyal (batas keras: jangan pernah menggabungkan lebih dari 3) antara 40–59% yang berbagi setidaknya satu dari:
- Objek identitas pengguna yang sama (user_id, email, akun yang sama)
- Langkah berurutan dalam alur kerja yang sama
- Kelemahan komplementer (kelemahan rate limit + endpoint OTP, IDOR read + IDOR write)
- Batas kepercayaan yang sama (unauthenticated + weak auth = keruntuhan batas)

**JANGAN jalankan chain-exploration jika sinyal tidak berbagi satu pun di atas.** Dua sinyal lemah yang tidak terkait pada permukaan yang sama sekali berbeda bukan chain — itu dua jalan buntu terpisah. Menguji interaksinya membuang token pada noise kombinatorial.

**Batas keras:**
- Maksimum 2–3 sinyal digabungkan per sesi. Lebih dari 3 menciptakan ledakan kombinatorial.
- Sinyal harus berbagi setidaknya satu: grup endpoint yang sama, objek identitas yang sama, atau alur kerja yang sama
- Setiap sinyal harus memiliki pasangan request/response terdokumentasi di leads/ atau notes/ sebelum digabungkan
- Hipotesis chain harus spesifik: "A memungkinkan B" atau "A+B bersama menghasilkan dampak X" — bukan "ini mungkin terkait"

## Step 0 — Muat Sinyal
Baca setiap file sinyal yang direferensikan dari `leads/` atau `notes/`.
Untuk setiap sinyal, ekstrak:
- Endpoint
- Apa sinyalnya (perbedaan response persis)
- Tingkat keyakinan
- Apa yang tidak dapat dilakukannya sendirian

## Step 1 — Hipotesis Chain
Bentuk hipotesis interaksi spesifik:
```
Signal A: [what it does, 40-59% confidence]
Signal B: [what it does, 40-59% confidence]
Chain hypothesis: [how A enables B, or how A+B together = impact]
Combined success condition: [what full chain PoC looks like]
```

Jangan lanjut tanpa hipotesis chain yang spesifik. "Kedua ini tampak terkait" bukan hipotesis.

## Step 2 — Klasifikasi Tipe Endpoint
Klasifikasikan tipe chain:
- `sequence chain` — A harus terjadi sebelum B (langkah 1 memungkinkan langkah 2)
- `parallel chain` — A dan B berjalan bersamaan (varian race condition)
- `state chain` — A merusak state yang kemudian dieksploitasi B
- `identity chain` — A mengekspos info identitas yang digunakan B untuk akses

## Step 3 — Protokol Pengujian Chain
Uji interaksi, bukan sinyal secara terisolasi.

**Sequence chain:**
1. Eksekusi sinyal A untuk menetapkan state
2. Segera eksekusi sinyal B menggunakan state dari A
3. Amati hasil gabungan vs hasil terisolasi

**Parallel chain:**
1. Siapkan request sinyal A dan B
2. Eksekusi bersamaan (Caido parallel replay)
3. Amati hasil race window

**State chain:**
1. Picu sinyal A untuk merusak state
2. Verifikasi korupsi state (pemeriksaan perantara)
3. Eksekusi sinyal B terhadap state yang rusak

**Identity chain:**
1. Gunakan sinyal A untuk mendapatkan materi identitas (ID, token, email)
2. Gunakan materi yang diperoleh dalam sinyal B
3. Verifikasi akses lintas identitas

## Step 3.5 — Kill Switch Chain (Sadar Tipe)
Terapkan setelah setiap langkah uji chain — jangan lanjut jika kondisi kill terpenuhi.

| Tipe chain | Kondisi kill |
|-----------|---------------|
| Sequence | Semua permutasi urutan mengembalikan hasil identik → chain mati |
| Parallel (race) | 10 + 20 + 50 request paralel menunjukkan no timing variance → race window tidak ada |
| State corruption | Pemeriksaan state setelah A menunjukkan tidak ada korupsi → B tidak dapat dipicu → chain mati |
| Identity | A tidak menghasilkan materi identitas yang dapat dieksploitasi B → chain mati |

**Kill chain universal:**
- Tool call yang sama gagal 3 kali dengan error identik → ubah pendekatan atau kill thread
- Penghitung retry mencapai 5 pada aksi yang sama tanpa perubahan strategi → kill thread

**JANGAN kill parallel chain dari pola response berurutan.** Race condition membutuhkan eksekusi paralel — response identik berurutan adalah hal yang diharapkan dan tidak relevan dengan kelayakan race chain.

## Step 4 — Filter False Positive
Sebelum menandai chain sebagai ≥60%:
1. Hasil gabungan benar-benar berbeda dari hasil individual?
2. Tindakan chain benar-benar dilakukan (bukan hanya diterima)?
3. Dampaknya nyata (bukan hanya perbedaan kosmetik pada dua response)?
4. Dapat direproduksi dua kali dari state bersih?
Ada TIDAK → turunkan keyakinan chain 20%.

## Step 5 — Eskalasi
| Keyakinan gabungan | Tindakan |
|--------------------|----|
| <60% | Drop chain. Catat di ringkasan akhir sesi sebagai "chain tested, no interaction effect" |
| 60–79% | Simpan urutan chain ke leads/ sebagai chain variant |
| 80–89% | Bangun PoC chain penuh → primitives/gadget-chain-[slug].md |
| 90%+ | PoC penuh terkonfirmasi → findings/ + jalankan /chain-builder untuk ekstensi lebih lanjut |

## Step 6 — Ringkasan Akhir Sesi
```
Chain tested:   [A + B description]
Interaction:    [observed / not observed]
Confidence:     [X%]
Outcome:        [escalated to leads|primitives|findings | dropped]
Next:           [if dropped: why | if escalated: what to chain next]
```

## Catatan
- Sesi chain exploration bertipe exploitation — satu hipotesis chain per sesi
- Jika chain gagal, sinyal individual tidak ditingkatkan — tetap pada keyakinan aslinya
- Jika chain berhasil, kedua sinyal dapat direferensikan dalam finding gabungan
- Caido: simpan urutan penuh sebagai sesi replay bernama untuk dokumentasi PoC
