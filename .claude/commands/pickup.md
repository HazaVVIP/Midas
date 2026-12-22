---
name: pickup
description: Lanjutkan sesi hunt sebelumnya. Tampilkan apa yang sudah diuji, apa yang ditemukan, apa yang belum diuji, dan lanjutkan tepat dari tempat Anda berhenti.
argument-hint: "[target-name] [optional: session-date]"
---

Lanjutkan hunt pada `$ARGUMENTS`.

## Langkah

1. **Muat konteks target** — baca `targets/[target]/CLAUDE.md` dan `targets/[target]/SESSION.md`.

2. **Temukan sesi terakhir** — periksa `targets/[target]/sessions/` untuk folder sesi paling baru (atau yang cocok dengan tanggal jika diberikan).

3. **Baca state sesi**:
- `SESSION_RUNTIME.md` — apa yang sedang berjalan, di mana berhenti
- `notes/session-*.md` — apa yang diamati selama sesi
- `leads/` — lead aktif apa pun yang belum dikejar
- `primitives/` — gadget terkonfirmasi yang belum di-chain
- `findings/` — bug terkonfirmasi yang belum dilaporkan
- Ringkasan compaction apa pun yang ditulis sebelum reset konteks

4. **Identifikasi thread terbuka**:
- Lead dengan `status: active` → kejar ini dulu
- Endpoint di catatan yang ditandai "needs follow-up"
- Sinyal kill switch: apakah sesi dihentikan pada checkpoint 2 jam atau 4 jam?

5. **Munculkan area yang belum diuji**:
- Kelas bug apa yang TIDAK tercakup sesi terakhir
- Endpoint di output recon yang belum dikunjungi
- Payload yang disebut di catatan tetapi belum dikonfirmasi

6. **Rencana lanjutan**:
- Mulai dengan lead aktif berkeyakinan tertinggi
- Lalu permukaan prioritas tinggi yang belum diuji
- Terapkan kill switch: jika sesi terakhir tidak ada sinyal setelah 2 jam pada target ini, pertimbangkan berpindah

## Output
```
## Pickup: [target] — last session [date]

### What Was Found
- Confirmed: [findings/primitives]
- Active leads: [leads with status: active]

### What Was Tested (don't repeat)
- Endpoints: [list]
- Bug classes: [list]

### Where to Resume
1. [Highest priority open thread]
2. [Second priority]
3. [Untested surface]

### Recommended Start
/hunt [target] [focus area based on open threads]
```
