---
description: Impor direktori target dari arsip lokal
argument-hint: "<target> --archive <path>"
---

Impor target dari arsip lokal yang dipercaya. Tidak menimpa direktori target yang sudah ada.

## Penggunaan

```
/import-target <target> --archive <path>
```

## Contoh

Berikan nama target dan path arsip yang dibuat secara lokal atau diterima dari sumber tepercaya.

## Apa yang terjadi

1. Memvalidasi nama target dan isi arsip
2. Menolak path traversal, link, file khusus, dan target yang sudah ada
3. Mengekstrak ke staging lokal, lalu memindahkan ke `targets/<target>/`

## Eksekusi

```bash
bash ".claude/tools/targets/import-target.sh" \
  -Target "[target]" -Archive "_tmp/target-archives/[archive].tar.gz"
```

## Catatan

- Target yang sudah ada tidak ditimpa; pindahkan atau arsipkan secara manual terlebih dahulu jika penggantian memang disengaja.
- Jangan impor arsip dari sumber yang tidak dipercaya.
