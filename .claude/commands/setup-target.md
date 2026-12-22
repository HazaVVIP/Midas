---
description: Buat kerangka target standar dan file memori awal
argument-hint: "<target-name>"
---

Buat atau perbaiki workspace target untuk `$0`.

Tindakan:
1. Pastikan `targets/$0` ada.
2. Pastikan SEMUA direktori ini ada (buat dengan `mkdir -p`):
- `notes/`, `leads/`, `primitives/`, `findings/`
- `reports/submitted/`, `reports/unsubmitted/`
- `cache/requests/`, `cache/responses/`, `cache/js/`, `cache/endpoints/`, `cache/techniques/`
- `repos/`    ← untuk repo source hasil git-clone dari target
- `_tmp/`     ← ruang scratch sesi; file dihapus setelah setiap sesi
3. Buat `targets/$0/CLAUDE.md` dari template target standar jika belum ada.
4. Buat `targets/$0/SESSION.md` jika belum ada.
5. Ringkas apa yang dibuat dan apa yang masih membutuhkan data scope manual.

Aturan path yang ditegakkan:
- Semua `git clone` untuk target ini masuk ke `targets/$0/repos/<repo-name>/` — jangan pernah di root hacking.
- Semua file scratch sesi masuk ke `targets/$0/_tmp/` — bersihkan di akhir sesi.
- Jangan pernah menulis file target di root hacking (`$CLAUDE_PROJECT_DIR`, yaitu `~/Desktop/MUDHAXK-CLAUDE/hacking/`).
- Gunakan path relatif forward-slash di semua perintah bash.
