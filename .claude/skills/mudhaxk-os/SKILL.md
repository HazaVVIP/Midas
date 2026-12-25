---
name: mudhaxk-os
description: GUNAKAN SKILL INI saat memulai program baru, menetapkan prioritas sesi, memutuskan apa yang akan dihunt berikutnya, atau menyelaraskan pekerjaan dengan sistem operasi dan blueprint Mudhaxk. Ini adalah skill strategi tingkat atas.
---

# Sistem Operasi Mudhaxk

## Tujuan
Skill ini menerapkan sistem operasi, blueprint, dan metodologi bug bounty Mudhaxk sebagai lapisan keputusan tingkat atas untuk seluruh sesi.

Ini menjawab:
- Apa yang harus diuji dulu?
- Apa yang layak mendapat waktu sekarang?
- Apa yang harus di-cache, dicatat, dieskalasi, atau dibuang?
- Kapan scanning harus berhenti dan eksploitasi terkendali dimulai?

## Model Inti
Perlakukan sistem sebagai enam lapisan:
1. Konteks: scope, model auth, peta target, folder sesi
2. Memori: aturan persisten, gadget terbukti, catatan spesifik target
3. Skill: logika kelas bug dengan output uji eksplisit
4. Kontrol tool: proxy, request, filesystem, helper shell
5. Otomasi: batch run, retry, prompt exploit, alur kerja berulang
6. Umpan balik: hook, prioritas, notifikasi, keputusan laporan

Jika ada lapisan yang lemah, perbaiki lapisan itu sebelum menskalakan alur kerja.

## Prioritas Inti
Urutan hunt default:
1. Kontrol akses dan IDOR
2. Eskalasi privilege
3. Bypass autentikasi dan bug siklus hidup
4. Over-permission GraphQL
5. Business logic hanya ketika dapat memengaruhi uang, akses, atau state admin

Alokasi waktu default:
- 60% auth + IDOR
- 20% privesc + state corruption
- 10% recon + GraphQL + penemuan endpoint JS
- 10% pelaporan, validasi, pembersihan

## Rutinitas Startup Target Baru
Sebelum pengujian aktif, jawab ini:
- Aset apa yang dalam scope?
- Apakah ada REST API, GraphQL, aplikasi mobile, panel admin, upload file?
- Model auth apa yang ada: JWT, cookie, OAuth, alur refresh, OTP, magic link?
- Identifier apa yang muncul: user_id, org_id, email, UUID, invoice_id, account_id?
- Batas role apa yang ada: guest, user, org admin, owner, support?

Lalu prioritaskan:
- API dulu
- Batas kontrol akses kedua
- Aksi pengubah state ketiga
- Permukaan rawan error keempat

## Aturan Operasional
- POC atau GTFO: tidak ada finding tanpa PoC end-to-end yang dapat direproduksi.
- Berpikir mendalam, menulis minimal.
- Cache semuanya. Gunakan ulang catatan, primitive, response, dan peta sebelumnya sebelum menguji ulang.
- Eskalasi hanya ketika keyakinan membenarkan biayanya.
- Jika sistem menjadi lebih berat daripada hacking-nya, sederhanakan dan mulai manual-first.

## Standar Eskalasi
- Observasi -> notes
- Keyakinan >= 0.60 -> leads
- Keyakinan >= 0.85 dengan gadget yang dapat direproduksi -> primitives
- Keyakinan = 1.00 dengan PoC penuh -> findings / reports

## Disiplin Kill-Switch
- Tidak ada sinyal anomali setelah 2 jam pada permukaan target: turunkan.
- Tidak ada gadget terkonfirmasi setelah 4 jam: drop.
- Satu sinyal lemah tetapi kredibel: satu blok ekstensi terfokus saja.
- Jangan pernah menyimpan bug standalone rendah/sedang selamanya menunggu chain yang sempurna.

## Kontrak Output Wajib
Setiap kali Anda menggunakan skill ini, akhiri dengan:
1. Kelas bug utama untuk difokuskan sekarang
2. Tindakan berikutnya yang spesifik
3. Kondisi berhenti
4. File apa yang harus diperbarui berikutnya

Gunakan format ini:
```text
FOCUS: <bug class / surface>
NEXT_ACTION: <single concrete move>
STOP_IF: <clear kill switch>
WRITE_TO: <notes|leads|primitives|findings>/<filename>.md
```

## Hubungan dengan Skill Lain
- Gunakan `auth-surface-enum`, `graphql-recon`, `recon`, atau `frontend-analysis` untuk pekerjaan kelas bug; uji IDOR/privesc/state-corruption secara manual.
- Gunakan `exploit-generator` setelah sinyal ada dan Anda membutuhkan rencana payload yang dapat dieksekusi.
- Gunakan `response-comparator` saat response baseline vs termodifikasi perlu dibandingkan.
- Gunakan `/chain-builder` hanya setelah gadget terkonfirmasi.
