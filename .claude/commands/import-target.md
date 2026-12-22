---
description: Impor direktori target dari Cloudflare R2 (dibagikan oleh anggota tim)
argument-hint: "<target> [--key <identifier>] [--list] [--search <query>]"
---

Impor direktori target dari Cloudflare R2 yang dibagikan melalui `/export-target`. Mendukung daftar semua target yang tersedia, pencarian, dan impor versi tertentu.

## Penggunaan

```
/import-target <target>              # Import latest version
/import-target <target> --key <id>   # Import specific version (from share identifier)
/import-target --list               # List all available targets
/import-target --search <query>      # Search for a target
```

## Contoh

### Impor versi terbaru
```
/import-target swissb
```
Mengunduh ekspor terbaru `swissb` dari R2.

### Impor dari share identifier
```
/import-target swissb --key targets/swissb-20260604-213000.tar.gz
```
Saat seseorang membagikan identifier setelah `/export-target`, tempel persis seperti itu.

### Daftar semua target yang tersedia
```
/import-target --list
```
Menampilkan tabel semua target di R2 dengan jumlah versi dan timestamp.

### Cari target
```
/import-target --search swiss
```
Menemukan semua target yang cocok dengan "swiss" pada namanya.

## Apa yang terjadi

1. Mengunduh arsip dari R2
2. Mencadangkan target lokal yang sudah ada (mengganti nama dengan `.backup-<timestamp>`)
3. Mengekstrak ke `targets/<target>/`

## Eksekusi

```bash
# List all
bash ".claude/scripts/import-target.sh" -List

# Search
bash ".claude/scripts/import-target.sh" -Search "[query]"

# Import latest
bash ".claude/scripts/import-target.sh" -Target "[target]"

# Import specific key
bash ".claude/scripts/import-target.sh" -Target "[target]" -Key "[key]"
```

## Catatan

- Target yang sudah ada dicadangkan sebelum ditimpa
- Bucket R2 dibagikan ke seluruh tim
- Lihat apa yang tersedia dulu dengan `/import-target --list`
