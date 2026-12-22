---
description: Tarik pembaruan skill plumbing terbaru dari server tim (lintas platform)
argument-hint: "[--dry-run] [--yes]"
audience: team
---

Ambil manifest plumbing publik dari server skill tim, diff SHA-256 setiap file terhadap salinan lokal Anda di `.claude/skills/on-demand/`, dan unduh hanya file yang berubah. Penulisan bersifat atomik (file sementara + rename) dan file lokal tidak pernah dihapus — ini adalah sisi PULL dari `/push-plumbing`.

## Penggunaan

```
/sync-plumbing               # print the diff, then download changed files
/sync-plumbing --dry-run     # print the diff, download nothing
/sync-plumbing --yes         # download without the confirm prompt
```

## Apa yang terjadi

1. **Mengambil** `GET /plumbing-manifest` (publik, tanpa token) dan membaca versi + peta SHA-256 per file
2. **Mendiff** setiap file manifest terhadap `.claude/skills/on-demand/<dest>` — mengumpulkan added / updated, dan mencatat file yang dihapus di server (salinan lokal Anda dipertahankan)
3. **Mengunduh** hanya file yang berubah via `GET /plumbing/<file>` dengan bearer token Anda, memverifikasi masing-masing terhadap hash manifest, dan menulis secara atomik ke `.claude/skills/on-demand/`
4. **Mencetak** versi lama→baru, baris `✓ added/updated` per file, dan ringkasan

## Catatan

- Node murni, tanpa dependensi — berjalan di macOS / Linux / Windows (Node 16+)
- Set `MUDHAXK_SKILLS_TOKEN` sebelum menjalankan — hanya diperlukan saat file harus diunduh (diff-nya sendiri berfungsi tanpa token)
- Override server dengan `MUDHAXK_SKILLS_URL` (default `https://mudhaxk-skills-mcp.fly.dev`)
- Tidak pernah destruktif: file yang dihapus di server dilaporkan tetapi dibiarkan di disk

## Eksekusi

```bash
node .claude/tools/sync-plumbing.mjs "$@"
```
