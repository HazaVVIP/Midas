---
description: Buat arsip lokal untuk target saat ini
argument-hint: "<target>"
---

Ekspor direktori target ke arsip lokal. Arsip tidak diunggah atau dibagikan otomatis.

## Penggunaan

```
/export-target <target>
```

## Apa yang terjadi

1. Memastikan `targets/<target>/` tersedia
2. Membuat arsip bertimestamp di `_tmp/target-archives/`

## Output

## Eksekusi

```bash
bash ".claude/tools/targets/export-target.sh" -Target "[target]"
```

## Catatan

- Arsip tersimpan lokal dan direktori `_tmp/` diabaikan Git.
- Untuk sinkronisasi tim, gunakan remote Git yang diotorisasi. Integrasi R2 lama, jika tetap dipakai, bersifat opsional dan terpisah dari alur inti.
