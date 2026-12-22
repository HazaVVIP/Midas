---
description: Muat folder target, verifikasi file-nya, dan ringkas konteks awal
argument-hint: "<target-name>"
---

Muat target `$0` dari `targets/$0`.

Checklist:
1. Konfirmasi `targets/$0` ada.
2. Baca `targets/$0/CLAUDE.md` jika ada.
3. Baca `targets/$0/SESSION.md` jika ada.
4. Verifikasi folder `notes`, `leads`, `primitives`, `findings`, `reports`, dan `cache` ada.
5. Ringkas scope, pembatasan, konteks auth, dan hipotesis pertama.
6. Jika file hilang, buat kerangka target standar sebelum melanjutkan.
