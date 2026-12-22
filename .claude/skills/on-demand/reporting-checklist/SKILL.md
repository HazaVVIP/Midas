---
name: reporting-checklist
description: GUNAKAN SKILL INI saat finding terlihat nyata dan Anda perlu mengubahnya menjadi laporan siap-kirim yang ringkas dengan disiplin bukti dan dampak.
---

# Daftar Periksa Pelaporan

## Tujuan
Skill ini mengubah masalah tervalidasi menjadi laporan bug bounty yang bersih.

## Prasyarat
- Bug memiliki PoC yang dapat direproduksi.
- Perilaku baseline dan termodifikasi disimpan.
- Scope telah diperiksa ulang.
- Dampak terikat pada kemampuan atau akses data korban yang sebenarnya.

## Bagian yang Diperlukan
1. Ringkasan
2. Endpoint atau fitur yang terdampak
3. Prasyarat
4. Reproduksi langkah demi langkah
5. Hasil yang diharapkan
6. Hasil aktual
7. Dampak
8. Referensi bukti

## Persyaratan Bukti
- referensi request
- referensi response
- hasil perbandingan
- konteks akun/role
- jika tersedia, sesi Caido atau ID request
- bukti diunggah ke Console via `console-cli attach` (screenshot/HAR/video), bukan hanya direferensikan berdasarkan path — itu dirender di Console web UI di `/api/attachments/<id>` sehingga manusia meninjaunya di browser

## Aturan Pelaporan
- Tanpa hype
- Tanpa "could lead to" yang kabur
- Tanpa inflasi severity
- Ikat dampak pada akses, tindakan, atau paparan data yang konkret
- Jika bug bergantung pada chain, jelaskan setiap gadget dengan jelas

## Kontrak Output
```text
TITLE: <clear bug title>
SUMMARY: <1-2 lines>
REPRO_STEPS:
1. ...
2. ...
3. ...
IMPACT: <concrete impact>
EVIDENCE:                       # uploaded to the Console via `console-cli attach` — not just referenced by path
- <evidence item + Console attachment (screenshot/har/video)>
- <evidence item + Console attachment (screenshot/har/video)>
```
