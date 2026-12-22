---
name: response-comparator
description: GUNAKAN SKILL INI saat membandingkan respons baseline vs termodifikasi untuk mengonfirmasi IDOR, auth bypass, state corruption, atau privilege escalation. Ini adalah lapisan konfirmasi untuk validasi exploit.
---

# Response Comparator

## Tujuan
Skill ini memverifikasi apakah request yang dimodifikasi benar-benar mengubah otorisasi atau state.

Gunakan kapan pun Anda memiliki:
- request baseline vs victim-swapped
- state auth sebelum/sesudah
- token lama vs token baru
- org attacker vs org victim
- token role=user vs role=admin

## Input yang Diperlukan
- Request/response baseline
- Request/response termodifikasi
- Hipotesis yang diuji

## Prioritas Perbandingan
Bandingkan dalam urutan ini:
1. Status code
2. Ada atau tidaknya field sensitif
3. Identitas objek dalam response
4. Perubahan jumlah/panjang
5. Perubahan kapabilitas
6. Perilaku error

## Perbedaan Sinyal Tinggi
Eskalasi segera jika salah satu benar:
- 403/401 -> 200
- email, nama, org, invoice, token, atau secret victim muncul
- identitas objek response berubah ke pengguna atau tenant lain
- aksi berhasil pada objek victim
- field atau kontrol admin-only menjadi dapat diakses

## Perbedaan Sinyal Lemah
Perlakukan sebagai lemah kecuali dikonfirmasi:
- perbedaan panjang kecil
- perubahan pesan generik
- perbedaan timing saja
- perubahan urutan field kosmetik

## Kontrak Output Wajib
Kembalikan:
```json
{
  "hypothesis": "",
  "status_diff": "",
  "field_diffs": [],
  "identity_diff": "",
  "capability_diff": "",
  "success_indicator": "",
  "verdict": "no_signal|weak_signal|strong_signal"
}
```

## Aturan Keputusan
- `strong_signal`: pindah ke `primitives/` atau konfirmasi exploit aktif
- `weak_signal`: satu percobaan terfokus lagi saja
- `no_signal`: catat dan berhenti
