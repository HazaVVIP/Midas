---
description: Dorong pembaruan skill plumbing ke Fly.io agar anggota tim dapat menyinkronkannya
argument-hint: "[--dry-run] [--skills-only]"
---

Paket setiap skill plumbing yang berubah, buat ulang manifest dengan hash SHA-256 dan changelog, lalu deploy ke Fly.io dalam push rolling tanpa downtime. Anggota tim kemudian dapat menjalankan `/sync-plumbing` di repo mereka sendiri untuk menarik pembaruan.

## Penggunaan

```
/push-plumbing                # full push: sync + manifest + deploy
/push-plumbing --dry-run      # show what would change, skip deploy
/push-plumbing --skills-only  # sync + manifest only, skip deploy (useful before a manual fly deploy)
```

## Apa yang terjadi

1. **Menyinkronkan** setiap skill plumbing dari `.claude/skills/on-demand/` ke `mudhaxk-skills-mcp/skills-plumbing/` — hanya file yang berubah yang ditulis
2. **Membuat ulang** `plumbing-manifest.json` dengan hash SHA-256 per file, string versi (`YYYY.MM.DD.N`), dan entri changelog yang mencantumkan file yang ditambahkan/diperbarui/dihapus
3. **Meng-commit** perubahan `src/` apa pun di `mudhaxk-skills-mcp` ke git (file skill dibundel Docker, tidak dilacak)
4. **Men-deploy** ke Fly.io dengan `fly deploy --strategy rolling` — kedua mesin diperiksa kesehatannya sebelum traffic dialihkan

## Catatan

- Hanya file yang berubah yang ditulis — jika tidak ada yang berubah, langkah deploy otomatis dilewati
- Manifest bersifat publik (`GET /plumbing-manifest`) — tidak perlu token bagi anggota tim untuk memeriksa versi
- Unduhan file memerlukan bearer token (`GET /plumbing/:file.md`) — cabut `MUDHAXK_SKILLS_TOKEN` untuk memutus akses

## Eksekusi

```bash
bash ".claude/scripts/push-plumbing-updates.sh" [--dry-run] [--skills-only]
```
