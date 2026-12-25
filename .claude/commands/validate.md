---
description: Jalankan pemeriksaan validator + triager pada sebuah finding sebelum dikirim
argument-hint: "[finding-file or slug]"
---

Jalankan validasi pra-pengiriman penuh pada `$ARGUMENTS`.

## Langkah
1. Muat finding dari `findings/` — gunakan slug atau nama file untuk menemukannya.
2. Muat primitive apa pun yang direferensikan dari `primitives/`.
3. Jalankan pemeriksaan `validator/SKILL.md`: skoring false positive, pemeriksaan keyakinan, akurasi severity, kualitas laporan.
4. Jalankan pemeriksaan skill `triager`: pola N/A platform, risiko reputasi akun, gerbang kualitas laporan.
5. **Jalankan pemeriksaan realisme interaksi pengguna** (per aturan tidak dapat ditawar CLAUDE.md + `/hunt` Step 6.5):
- Enumerasi setiap tindakan korban yang dibutuhkan
- Putusan: realistis (satu klik / terpicu otomatis / penggunaan normal) vs tidak realistis (rangkaian multi-klik / drag-drop / mengetik payload penyerang / menutup peringatan / devtools terbuka)
- Jika tidak realistis dan tidak dapat dikurangi → NO-GO dengan alasan "requires unlikely user interaction — would be marked N/A by triager"
6. Keluarkan putusan go/no-go dengan item spesifik untuk diperbaiki jika no-go.

## Aturan
- Jangan lewati salah satu pemeriksaan. Validator menangkap masalah teknis. Triager menangkap masalah platform.
- Jika keyakinan bukan 100% (PoC end-to-end penuh), keluarkan NO-GO segera — jangan lanjutkan.
- Severity harus menjadi tier terendah yang dapat dipertahankan, bukan yang tertinggi mungkin.
- Output harus dapat ditindaklanjuti: jika no-go, daftar persis apa yang perlu diperbaiki sebelum mengirim ulang.

## Format output
```
Finding: [title]
Validator score: [0-100] — [PASS / NEEDS FIX]
Triager flags: [list or "none"]
Severity check: [P1/P2/P3/P4] — [conservative / overclaimed]
GO / NO-GO
[If NO-GO: numbered list of specific fixes required]
```
