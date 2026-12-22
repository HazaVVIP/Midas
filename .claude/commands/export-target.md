---
description: Ekspor target ke Cloudflare R2 untuk dibagikan dengan anggota tim
argument-hint: "<target>"
---

Ekspor direktori target ke Cloudflare R2 sebagai arsip terkompresi. Anggota tim kemudian dapat mengimpornya dengan `/import-target <target>`.

## Penggunaan

```
/export-target <target>
```

## Apa yang terjadi

1. Mengompres `targets/<target>/` menjadi `.tar.gz` (atau `.zip` jika tar tidak tersedia)
2. Mengunggah ke bucket R2 `mudhaxk-claude` dengan key bertimestamp
3. Mengeluarkan **share identifier** — kirim ini ke siapa pun di tim
4. Membersihkan arsip lokal

## Output

Setelah ekspor, Anda akan melihat:
```
============================================
Export complete!
============================================

Share this identifier:
targets/swissb-20260604-213000.tar.gz

Team members can import with:
/import-target swissb --key targets/swissb-20260604-213000.tar.gz
Or just (gets latest version):
/import-target swissb
```

## Berbagi dengan tim

Kirim string identifier ke anggota tim Anda. Mereka menempelkannya ke sesi Claude Code mereka:
```
/import-target swissb --key targets/swissb-20260604-213000.tar.gz
```

## Eksekusi

```bash
bash ".claude/scripts/export-target.sh" -Target "[target]"
```

## Catatan

- Setiap ekspor membuat **versi baru** — versi lama disimpan di R2
- Beberapa orang dapat mengekspor target yang sama — versi dilacak berdasarkan timestamp
- Bucket R2: `s3://mudhaxk-claude/targets/`
- Region: Western Europe (WEUR)
